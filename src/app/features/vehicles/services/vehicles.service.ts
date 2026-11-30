import { Injectable, inject } from '@angular/core';
import { NotFoundError, mapSupabaseError } from '@core/errors';
import { SupabaseService } from '@core/supabase';
import { normalizeEcuadorPlate } from '@shared/utils/ecuador-plate.validator';
import { DuplicatePlateError } from '../models/duplicate-plate.error';
import { TABLE_PAGE_SIZE } from '@shared/components/pagination/pagination';
import {
  OrderPage,
  OrderStatus,
  OwnerOption,
  Vehicle,
  VehicleInput,
  VehicleMatch,
  VehiclePage,
  VehicleSummary,
  VehicleTransmission,
} from '../models/vehicle.model';

/** Fila que devuelve la función `search_vehicles`. */
interface VehicleRow {
  id: string;
  license_plate: string;
  make: string;
  model: string;
  year: number;
  color: string | null;
  transmission: VehicleTransmission | null;
  vin: string | null;
  has_key: boolean;
  key_code: string | null;
  notes: string | null;
  owner_id: string | null;
  owner_first_name: string | null;
  owner_last_name: string | null;
  owner_phone: string | null;
  total_count: number | string;
}

/** Fila de `work_orders` que se lee para el historial de un vehículo. */
interface OrderRow {
  id: string;
  sequence_number: string | null;
  status: OrderStatus;
  reported_problem: string;
  created_at: string;
}

/** Fila completa de `vehicles`. */
interface VehicleFullRow {
  id: string;
  license_plate: string;
  make: string;
  model: string;
  year: number;
  color: string | null;
  vin: string | null;
  transmission: VehicleTransmission | null;
  has_key: boolean;
  key_code: string | null;
  notes: string | null;
}

/** Fila que devuelve `search_customers` (solo `owner` y `advisor` reciben el teléfono). */
interface OwnerRow {
  id: string;
  first_name: string;
  last_name: string;
  phone: string | null;
}

/** Nombre del índice único de placa por taller (migración de vehículos). */
const PLATE_INDEX = 'idx_vehicles_plate';

/** Cuántos clientes se ofrecen al buscar propietario. */
const OWNER_SEARCH_LIMIT = 20;

/** Acceso a los datos de vehículos (UC-VEH). Los componentes nunca llaman a Supabase. */
@Injectable({ providedIn: 'root' })
export class VehiclesService {
  private readonly supabase = inject(SupabaseService).client;

  /**
   * Busca vehículos del taller con la función `search_vehicles`: el texto se compara con la placa
   * y el VIN sin espacios ni guiones y sin distinguir mayúsculas. Sin texto lista todos, ordenados
   * por placa, cada uno con todo lo que muestra la tabla y su propietario actual.
   *
   * Pide **una página** (`page`, desde 1) de `TABLE_PAGE_SIZE` vehículos y devuelve además el total
   * de coincidencias. Si la página pedida pasa del final no vuelve ninguna fila y el total queda en 0.
   */
  async search(workshopId: string, query: string, page = 1): Promise<VehiclePage> {
    const { data, error } = await this.supabase.rpc('search_vehicles', {
      p_workshop_id: workshopId,
      p_query: query.trim() === '' ? null : query,
      p_limit: TABLE_PAGE_SIZE,
      p_offset: (page - 1) * TABLE_PAGE_SIZE,
    });
    if (error) throw mapSupabaseError(error);

    const rows = (data ?? []) as VehicleRow[];
    return {
      items: rows.map((row) => this.toSummary(row)),
      total: rows.length > 0 ? Number(rows[0].total_count) : 0,
    };
  }

  /**
   * Una página (desde 1) de las órdenes de trabajo del vehículo, de la más reciente a la más
   * antigua (UC-VEH-05), con el total. Lo que ve cada rol lo decide la base de datos (RLS).
   */
  async listOrders(vehicleId: string, page = 1): Promise<OrderPage> {
    const from = (page - 1) * TABLE_PAGE_SIZE;
    const { data, error, count } = await this.supabase
      .from('work_orders')
      .select('id, sequence_number, status, reported_problem, created_at', { count: 'exact' })
      .eq('vehicle_id', vehicleId)
      .order('created_at', { ascending: false })
      .order('id', { ascending: false })
      .range(from, from + TABLE_PAGE_SIZE - 1);
    if (error) throw mapSupabaseError(error);
    return {
      items: ((data ?? []) as unknown as OrderRow[]).map((row) => ({
        id: row.id,
        number: row.sequence_number,
        status: row.status,
        reportedProblem: row.reported_problem,
        createdAt: row.created_at,
      })),
      total: count ?? 0,
    };
  }

  /** Un vehículo por id, o `null` si no existe, está eliminado o es de otro taller. */
  async getById(id: string): Promise<Vehicle | null> {
    const { data, error } = await this.supabase
      .from('vehicles')
      .select('*')
      .eq('id', id)
      .is('deleted_at', null)
      .maybeSingle<VehicleFullRow>();
    if (error) throw mapSupabaseError(error);
    return data ? this.toVehicle(data) : null;
  }

  /**
   * Registra un vehículo y su propiedad en una sola operación (`create_vehicle`, UC-VEH-01).
   * `DuplicatePlateError` si otro vehículo del taller ya tiene esa placa; `NotFoundError` si el
   * cliente ya no existe o no es de este taller. La base de datos normaliza y valida los datos.
   */
  async create(workshopId: string, ownerId: string, input: VehicleInput): Promise<Vehicle> {
    const { data, error } = await this.supabase
      .rpc('create_vehicle', {
        p_workshop_id: workshopId,
        p_customer_id: ownerId,
        p_license_plate: input.licensePlate,
        p_make: input.make,
        p_model: input.model,
        p_year: input.year,
        p_color: this.orNull(input.color),
        p_vin: this.orNull(input.vin),
        p_transmission: this.orNull(input.transmission),
        p_has_key: input.hasKey,
        p_key_code: this.orNull(input.keyCode),
        p_notes: this.orNull(input.notes),
      })
      .single<VehicleFullRow>();
    if (error) throw await this.toWriteError(error, workshopId, input, ownerId);
    return this.toVehicle(data);
  }

  /**
   * Edita un vehículo (UC-VEH-04). `NotFoundError` si ya no existe o no se puede editar;
   * `DuplicatePlateError` si la placa nueva choca con otro vehículo. No cambia el propietario
   * (transferir es otro caso de uso).
   */
  async update(workshopId: string, id: string, input: VehicleInput): Promise<Vehicle> {
    const { data, error } = await this.supabase
      .from('vehicles')
      .update({
        license_plate: input.licensePlate,
        make: input.make,
        model: input.model,
        year: input.year,
        color: this.orNull(input.color),
        vin: this.orNull(input.vin),
        transmission: this.orNull(input.transmission),
        has_key: input.hasKey,
        key_code: this.orNull(input.keyCode),
        notes: this.orNull(input.notes),
      })
      .eq('id', id)
      .is('deleted_at', null)
      .select('*')
      .maybeSingle<VehicleFullRow>();
    if (error) throw await this.toWriteError(error, workshopId, input, undefined, id);
    if (!data) throw new NotFoundError('vehicle', id);
    return this.toVehicle(data);
  }

  /** El vehículo del taller con esa placa (se normaliza igual que al guardar), o `null`. */
  async findByPlate(
    workshopId: string,
    licensePlate: string,
    excludeId?: string,
  ): Promise<VehicleMatch | null> {
    let query = this.supabase
      .from('vehicles')
      .select('id, license_plate, make, model, year')
      .eq('workshop_id', workshopId)
      .eq('license_plate', normalizeEcuadorPlate(licensePlate))
      .is('deleted_at', null);
    if (excludeId) query = query.neq('id', excludeId);
    const { data, error } = await query.limit(1).maybeSingle<VehicleFullRow>();
    if (error) throw mapSupabaseError(error);
    return data
      ? {
          id: data.id,
          licensePlate: data.license_plate,
          make: data.make,
          model: data.model,
          year: data.year,
        }
      : null;
  }

  /**
   * Clientes del taller para elegir al propietario, con `search_customers` (nombre, celular o
   * cédula). Es lectura: los vehículos no crean ni editan clientes.
   */
  async searchOwners(workshopId: string, text: string): Promise<OwnerOption[]> {
    const { data, error } = await this.supabase.rpc('search_customers', {
      p_workshop_id: workshopId,
      p_query: text.trim() === '' ? null : text,
      p_limit: OWNER_SEARCH_LIMIT,
      p_offset: 0,
    });
    if (error) throw mapSupabaseError(error);
    return ((data ?? []) as OwnerRow[]).map((row) => this.toOwner(row));
  }

  /** Un cliente por id para prellenar el propietario (solo su nombre), o `null` si ya no está. */
  async getOwnerById(id: string): Promise<OwnerOption | null> {
    const { data, error } = await this.supabase
      .from('customers_public')
      .select('id, first_name, last_name')
      .eq('id', id)
      .is('deleted_at', null)
      .maybeSingle<OwnerRow>();
    if (error) throw mapSupabaseError(error);
    return data ? this.toOwner({ ...data, phone: null }) : null;
  }

  /** Traduce un error de escritura: placa repetida y cliente inexistente tienen su propio error. */
  private async toWriteError(
    error: { code?: string; message: string },
    workshopId: string,
    input: VehicleInput,
    ownerId?: string,
    excludeId?: string,
  ): Promise<Error> {
    if (error.code === '23505' && error.message.includes(PLATE_INDEX)) {
      const existing = await this.findByPlate(workshopId, input.licensePlate, excludeId).catch(
        () => null,
      );
      return new DuplicatePlateError(normalizeEcuadorPlate(input.licensePlate), existing);
    }
    if (error.message.includes('customer_not_found')) {
      return new NotFoundError('customer', ownerId ?? '');
    }
    return mapSupabaseError(error);
  }

  private orNull(value: string): string | null {
    return value === '' ? null : value;
  }

  private toVehicle(row: VehicleFullRow): Vehicle {
    return {
      id: row.id,
      licensePlate: row.license_plate,
      make: row.make,
      model: row.model,
      year: row.year,
      vin: row.vin,
      hasKey: row.has_key,
      keyCode: row.key_code,
      color: row.color,
      transmission: row.transmission,
      notes: row.notes,
    };
  }

  private toOwner(row: OwnerRow): OwnerOption {
    return { id: row.id, fullName: `${row.first_name} ${row.last_name}`, phone: row.phone };
  }

  private toSummary(row: VehicleRow): VehicleSummary {
    return {
      id: row.id,
      licensePlate: row.license_plate,
      make: row.make,
      model: row.model,
      year: row.year,
      color: row.color,
      transmission: row.transmission,
      vin: row.vin,
      hasKey: row.has_key,
      keyCode: row.key_code,
      notes: row.notes,
      owner:
        row.owner_id && row.owner_first_name !== null && row.owner_last_name !== null
          ? {
              id: row.owner_id,
              firstName: row.owner_first_name,
              lastName: row.owner_last_name,
              phone: row.owner_phone,
            }
          : null,
    };
  }
}

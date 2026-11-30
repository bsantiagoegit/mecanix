import {
  LucideCar,
  LucideCheck,
  LucideChevronDown,
  LucideChevronLeft,
  LucideChevronRight,
  LucideContactRound,
  LucideEye,
  LucideEyeOff,
  LucideInfo,
  LucideKeyRound,
  LucideLayoutDashboard,
  LucideLoaderCircle,
  LucideLockOpen,
  LucideLogOut,
  LucideMenu,
  LucideSearch,
  LucideSettings,
  LucideUsers,
  LucideX,
} from '@lucide/angular';

/**
 * Los iconos que usa la app, por nombre. Es el único lugar donde se importan de Lucide: así solo
 * se empaquetan estos y `app-icon` valida el nombre al compilar.
 *
 * Para añadir uno: importarlo arriba (nombres en https://lucide.dev/icons/) y registrarlo aquí con
 * su nombre en kebab-case.
 */
export const APP_ICONS = {
  car: LucideCar,
  check: LucideCheck,
  'chevron-down': LucideChevronDown,
  'chevron-left': LucideChevronLeft,
  'chevron-right': LucideChevronRight,
  'contact-round': LucideContactRound,
  eye: LucideEye,
  'eye-off': LucideEyeOff,
  info: LucideInfo,
  'key-round': LucideKeyRound,
  'layout-dashboard': LucideLayoutDashboard,
  'loader-circle': LucideLoaderCircle,
  'lock-open': LucideLockOpen,
  'log-out': LucideLogOut,
  menu: LucideMenu,
  search: LucideSearch,
  settings: LucideSettings,
  users: LucideUsers,
  x: LucideX,
} as const;

export type AppIconName = keyof typeof APP_ICONS;

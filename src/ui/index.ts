/**
 * Field Lab design system. Import from `@/ui` only.
 *
 * Mount `<UiProvider>` once near the app root (motion config, tooltip delays, toasts).
 */

// Primitives
export { Badge, type BadgeProps } from './primitives/badge';
export { Button, type ButtonProps } from './primitives/button';
export { Checkbox } from './primitives/checkbox';
export { Combobox, type ComboboxItemState, type ComboboxProps } from './primitives/combobox';
export {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogOverlay,
  DialogTitle,
  DialogTrigger,
  type DialogContentProps,
} from './primitives/dialog';
export {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuShortcut,
  DropdownMenuTrigger,
  type DropdownMenuItemProps,
} from './primitives/dropdown-menu';
export { IconButton, type IconButtonProps } from './primitives/icon-button';
export { Input } from './primitives/input';
export { Kbd } from './primitives/kbd';
export { Label } from './primitives/label';
export {
  Popover,
  PopoverAnchor,
  PopoverClose,
  PopoverContent,
  PopoverTrigger,
} from './primitives/popover';
export { ScrollArea, ScrollBar } from './primitives/scroll-area';
export {
  SegmentedControl,
  type SegmentedControlProps,
  type SegmentedOption,
} from './primitives/segmented-control';
export {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectSeparator,
  SelectTrigger,
  SelectValue,
} from './primitives/select';
export { Separator } from './primitives/separator';
export {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
  type SheetContentProps,
} from './primitives/sheet';
export { Skeleton } from './primitives/skeleton';
export { Slider, type SliderProps } from './primitives/slider';
export { Switch } from './primitives/switch';
export { Tabs, TabsContent, TabsList, TabsTrigger } from './primitives/tabs';
export { Textarea } from './primitives/textarea';
export { Toaster } from './primitives/toaster';
export { ToggleGroup, ToggleGroupItem } from './primitives/toggle-group';
export { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from './primitives/tooltip';
export { toast } from 'sonner';

// Domain components
export { CategoryIcon, type CategoryIconProps } from './category-icon';
export { DexNumber, type DexNumberProps } from './dex-number';
export { formatDexNumber } from './format';
export { EmptyState, type EmptyStateProps } from './empty-state';
export { GameBadge, type GameBadgeProps } from './game-badge';
export { Meter, type MeterProps } from './meter';
export { NumberTicker, type NumberTickerProps } from './number-ticker';
export { SectionLabel, type SectionLabelProps } from './section-label';
export { Sprite, type SpriteProps } from './sprite';
export { StatBar, type StatBarProps } from './stat-bar';
export { StatHex, type StatHexProps, type StatValues } from './stat-hex';
export { TypeBadge, TypeDot, type TypeBadgeProps, type TypeDotProps } from './type-badge';

// Infrastructure
export { UiProvider } from './provider';
export * from './motion';
export * from './sprites';
export { STAT_LABELS, STAT_SHORT_LABELS, STAT_BG_CLASS, type NatureEffect } from './stats';
export { setTheme, THEME_STORAGE_KEY, useTheme } from './theme';
export {
  TYPE_HUES,
  typeColor,
  typeLabel,
  typeSolidForeground,
  type Theme,
  type TypeRole,
} from './type-colors';
export { contrastRatio, formatOklch, relativeLuminance, type Oklch } from './color';

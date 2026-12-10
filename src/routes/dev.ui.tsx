import { createFileRoute, notFound } from '@tanstack/react-router';
import {
  CopyIcon,
  MoonIcon,
  MoreHorizontalIcon,
  PlusIcon,
  SearchIcon,
  Share2Icon,
  SlidersHorizontalIcon,
  SunIcon,
  Trash2Icon,
  UsersIcon,
} from 'lucide-react';
import { useState, type ReactNode } from 'react';

import { TYPE_SLUGS, type StatKey, type TypeSlug } from '@/data/schema';
import {
  Badge,
  Button,
  CategoryIcon,
  Checkbox,
  Combobox,
  contrastRatio,
  DexNumber,
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuShortcut,
  DropdownMenuTrigger,
  EmptyState,
  GameBadge,
  IconButton,
  Input,
  Kbd,
  Label,
  Meter,
  NumberTicker,
  Popover,
  PopoverContent,
  PopoverTrigger,
  ScrollArea,
  SectionLabel,
  SegmentedControl,
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
  Separator,
  setTheme,
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
  Skeleton,
  Slider,
  Sprite,
  StatBar,
  StatHex,
  Switch,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
  Textarea,
  toast,
  ToggleGroup,
  ToggleGroupItem,
  Tooltip,
  TooltipContent,
  TooltipTrigger,
  typeColor,
  TypeBadge,
  TypeDot,
  typeLabel,
  UiProvider,
  useTheme,
  type Theme,
} from '@/ui';

export const Route = createFileRoute('/dev/ui')({
  beforeLoad: () => {
    // Router control flow: `notFound()` is designed to be thrown.
    // eslint-disable-next-line @typescript-eslint/only-throw-error
    if (!import.meta.env.DEV) throw notFound();
  },
  component: GalleryPage,
});

// ---------------------------------------------------------------------------------------------
// Sample data
// ---------------------------------------------------------------------------------------------

interface SampleMon {
  id: number;
  name: string;
  types: readonly TypeSlug[];
}

const MONS: readonly SampleMon[] = [
  { id: 445, name: 'Garchomp', types: ['dragon', 'ground'] },
  { id: 6, name: 'Charizard', types: ['fire', 'flying'] },
  { id: 25, name: 'Pikachu', types: ['electric'] },
  { id: 94, name: 'Gengar', types: ['ghost', 'poison'] },
  { id: 130, name: 'Gyarados', types: ['water', 'flying'] },
  { id: 248, name: 'Tyranitar', types: ['rock', 'dark'] },
  { id: 282, name: 'Gardevoir', types: ['psychic', 'fairy'] },
  { id: 376, name: 'Metagross', types: ['steel', 'psychic'] },
  { id: 0, name: 'MissingNo. (broken sprite)', types: ['normal'] },
];

const GARCHOMP = { hp: 108, atk: 130, def: 95, spa: 80, spd: 85, spe: 102 };
const GABITE = { hp: 68, atk: 90, def: 65, spa: 50, spd: 55, spe: 82 };

const EFFECTIVENESS = [
  { label: '0', name: 'Immune', className: 'bg-eff-0 text-eff-0-fg' },
  { label: '¼', name: 'Double resist', className: 'bg-eff-quarter text-eff-quarter-fg' },
  { label: '½', name: 'Resist', className: 'bg-eff-half text-eff-half-fg' },
  { label: '1', name: 'Neutral', className: 'bg-eff-neutral text-eff-neutral-fg' },
  { label: '2', name: 'Weak', className: 'bg-eff-2 text-eff-2-fg' },
  { label: '4', name: 'Double weak', className: 'bg-eff-4 text-eff-4-fg' },
] as const;

/** A fixed slice of a weakness heatmap: attacking type × member multipliers (index into scale). */
const HEATMAP: readonly (readonly [TypeSlug, readonly number[]])[] = [
  ['ice', [5, 4, 3, 3, 4, 2]],
  ['dragon', [4, 3, 3, 3, 3, 3]],
  ['fairy', [4, 3, 3, 3, 2, 3]],
  ['ground', [0, 4, 4, 2, 3, 4]],
  ['electric', [0, 4, 2, 3, 5, 3]],
  ['fire', [2, 2, 3, 3, 2, 3]],
];

const NEUTRAL_TOKENS = [
  'bg',
  'surface-1',
  'surface-2',
  'surface-3',
  'surface-overlay',
  'border-subtle',
  'border-strong',
  'text',
  'text-muted',
  'text-faint',
] as const;

const SEMANTIC_TOKENS = [
  'accent',
  'accent-soft',
  'accent-text',
  'success',
  'success-soft',
  'warning',
  'warning-soft',
  'danger',
  'danger-soft',
  'focus-ring',
] as const;

const STAT_TOKENS: readonly StatKey[] = ['hp', 'atk', 'def', 'spa', 'spd', 'spe'];

// ---------------------------------------------------------------------------------------------
// Layout helpers
// ---------------------------------------------------------------------------------------------

function Section({
  id,
  label,
  title,
  children,
}: {
  id: string;
  label: string;
  title: string;
  children: ReactNode;
}) {
  return (
    <section id={id} aria-labelledby={`${id}-title`} className="scroll-mt-24">
      <SectionLabel>{label}</SectionLabel>
      <h2 id={`${id}-title`} className="mt-1 mb-6 text-xl font-semibold">
        {title}
      </h2>
      {children}
    </section>
  );
}

function Panel({ title, children }: { title?: string; children: ReactNode }) {
  return (
    <div className="rounded-lg border border-subtle bg-surface p-5 shadow-raised">
      {title && <h3 className="mb-4 text-sm font-medium text-muted">{title}</h3>}
      {children}
    </div>
  );
}

function Swatch({ token }: { token: string }) {
  return (
    <div className="flex flex-col gap-2">
      <div
        className="h-14 rounded-md border border-subtle"
        style={{ background: `var(--${token})` }}
      />
      <code className="numeric text-xs text-muted">--{token}</code>
    </div>
  );
}

// ---------------------------------------------------------------------------------------------
// Sections
// ---------------------------------------------------------------------------------------------

function ColourSection() {
  return (
    <Section id="colour" label="Tokens" title="Colour">
      <div className="grid gap-6">
        <Panel title="Graphite neutrals">
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-5">
            {NEUTRAL_TOKENS.map((token) => (
              <Swatch key={token} token={token} />
            ))}
          </div>
        </Panel>
        <Panel title="Signal and status">
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-5">
            {SEMANTIC_TOKENS.map((token) => (
              <Swatch key={token} token={token} />
            ))}
          </div>
        </Panel>
        <Panel title="Stats">
          <div className="grid grid-cols-3 gap-4 sm:grid-cols-6">
            {STAT_TOKENS.map((stat) => (
              <Swatch key={stat} token={`stat-${stat}`} />
            ))}
          </div>
        </Panel>
      </div>
    </Section>
  );
}

function TypeCard({ type, theme }: { type: TypeSlug; theme: Theme }) {
  const chip = contrastRatio(typeColor(type, 'ink', theme), typeColor(type, 'soft', theme));
  const solid = contrastRatio(typeColor(type, 'fg', theme), typeColor(type, 'solid', theme));
  return (
    <div className="flex flex-col gap-3 rounded-lg border border-subtle bg-surface p-4">
      <div className="flex items-center justify-between">
        <span className="flex items-center gap-2 text-sm font-medium">
          <TypeDot type={type} decorative />
          {typeLabel(type)}
        </span>
        <code className="numeric text-2xs text-faint">h {typeColor(type, 'solid', theme).h}</code>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <TypeBadge type={type} />
        <TypeBadge type={type} variant="solid" />
        <TypeBadge type={type} size="sm" />
      </div>
      <dl className="grid grid-cols-2 gap-x-2 numeric text-2xs text-muted">
        <dt>chip</dt>
        <dd className="text-right text-fg">{chip.toFixed(1)}:1</dd>
        <dt>solid</dt>
        <dd className="text-right text-fg">{solid.toFixed(1)}:1</dd>
      </dl>
    </div>
  );
}

function TypesSection({ theme }: { theme: Theme }) {
  return (
    <Section id="types" label="Tokens" title="Types">
      <p className="mb-4 max-w-2xl text-base text-muted">
        One hue per type at fixed lightness and chroma per role. Ratios are computed live for the
        current theme; the unit test asserts AA for every chip in both themes.
      </p>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {TYPE_SLUGS.map((type) => (
          <TypeCard key={type} type={type} theme={theme} />
        ))}
      </div>
    </Section>
  );
}

function EffectivenessSection() {
  return (
    <Section id="effectiveness" label="Tokens" title="Effectiveness scale">
      <div className="grid gap-6 lg:grid-cols-2">
        <Panel title="Diverging scale (cool resists, warm is weak)">
          <div className="grid grid-cols-6 gap-1">
            {EFFECTIVENESS.map((step) => (
              <div key={step.label} className="flex flex-col gap-1.5">
                <div
                  className={`grid h-12 place-items-center rounded-sm border border-subtle numeric text-sm font-semibold ${step.className}`}
                >
                  ×{step.label}
                </div>
                <span className="text-2xs text-muted">{step.name}</span>
              </div>
            ))}
          </div>
        </Panel>
        <Panel title="Heatmap sample">
          <table className="w-full border-separate border-spacing-1 text-sm">
            <caption className="sr-only">
              Damage taken by each member from six attacking types
            </caption>
            <thead>
              <tr>
                <th scope="col" className="sr-only">
                  Attacking type
                </th>
                {MONS.slice(0, 6).map((mon) => (
                  <th key={mon.id} scope="col" className="text-2xs font-medium text-muted">
                    {mon.name.slice(0, 4)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {HEATMAP.map(([type, cells]) => (
                <tr key={type}>
                  <th scope="row" className="pr-2 text-left">
                    <TypeBadge type={type} size="sm" />
                  </th>
                  {cells.map((index, column) => {
                    const step = EFFECTIVENESS[index] ?? EFFECTIVENESS[3];
                    return (
                      <td
                        key={column}
                        className={`h-8 rounded-sm text-center numeric text-xs font-semibold ${step.className}`}
                      >
                        {step.label === '1' ? '·' : `×${step.label}`}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </Panel>
      </div>
    </Section>
  );
}

function TypographySection() {
  const scale = [
    ['text-3xl', '44 / Display', 'Sixfold'],
    ['text-2xl', '32 / Title', 'Build your six'],
    ['text-xl', '24 / Heading', 'Coverage analysis'],
    ['text-lg', '20 / Subheading', 'Member editor'],
    ['text-md', '16 / Lead', 'Pick a game, draft six, export the card.'],
    ['text-base', '14 / Body', 'Base stats are shown for the selected game.'],
    ['text-sm', '13 / Small', 'Learnset filtered to Scarlet & Violet.'],
    ['text-xs', '12 / Caption', 'Updated 2 minutes ago'],
  ] as const;
  return (
    <Section id="type-scale" label="Tokens" title="Typography">
      <Panel>
        <div className="flex flex-col divide-y divide-subtle">
          {scale.map(([className, name, sample]) => (
            <div key={className} className="flex items-baseline gap-6 py-3">
              <code className="w-36 shrink-0 numeric text-xs text-faint">{name}</code>
              <span className={`${className} font-medium`}>{sample}</span>
            </div>
          ))}
          <div className="flex items-baseline gap-6 py-3">
            <code className="w-36 shrink-0 numeric text-xs text-faint">11 / Label</code>
            <SectionLabel>Section label</SectionLabel>
          </div>
          <div className="flex items-baseline gap-6 py-3">
            <code className="w-36 shrink-0 numeric text-xs text-faint">Mono / numeric</code>
            <span className="flex items-baseline gap-4">
              <DexNumber value={445} className="text-base" />
              <span className="numeric text-base">108 / 130 / 95 / 80 / 85 / 102</span>
            </span>
          </div>
        </div>
      </Panel>
    </Section>
  );
}

function ButtonsSection() {
  const variants = ['primary', 'secondary', 'outline', 'ghost', 'danger'] as const;
  return (
    <Section id="buttons" label="Primitives" title="Buttons">
      <Panel>
        <div className="flex flex-col gap-4">
          {variants.map((variant) => (
            <div key={variant} className="flex flex-wrap items-center gap-3">
              <code className="w-20 numeric text-xs text-faint">{variant}</code>
              <Button variant={variant} size="sm">
                Small
              </Button>
              <Button variant={variant}>
                <PlusIcon aria-hidden />
                Add to team
              </Button>
              <Button variant={variant} size="lg">
                Large
              </Button>
              <Button variant={variant} disabled>
                Disabled
              </Button>
            </div>
          ))}
          <Separator />
          <div className="flex flex-wrap items-center gap-3">
            <code className="w-20 numeric text-xs text-faint">icon</code>
            <IconButton label="Search" icon={<SearchIcon />} shortcut={<Kbd>/</Kbd>} />
            <IconButton label="Filters" icon={<SlidersHorizontalIcon />} variant="outline" />
            <IconButton label="Share" icon={<Share2Icon />} variant="secondary" size="sm" />
            <IconButton label="Remove" icon={<Trash2Icon />} variant="danger" />
            <Button asChild variant="outline">
              <a href="#buttons">Link styled as button</a>
            </Button>
          </div>
        </div>
      </Panel>
    </Section>
  );
}

function BadgesSection() {
  const variants = ['neutral', 'outline', 'accent', 'success', 'warning', 'danger'] as const;
  return (
    <Section id="badges" label="Primitives" title="Badges and keys">
      <Panel>
        <div className="flex flex-wrap items-center gap-3">
          {variants.map((variant) => (
            <Badge key={variant} variant={variant}>
              {variant}
            </Badge>
          ))}
          <Separator orientation="vertical" className="h-5" />
          <span className="flex items-center gap-1">
            <Kbd>Ctrl</Kbd>
            <Kbd>K</Kbd>
          </span>
          <Kbd>Esc</Kbd>
          <Kbd>↵</Kbd>
        </div>
      </Panel>
    </Section>
  );
}

function FormsSection() {
  const [type, setType] = useState<TypeSlug | null>('dragon');
  const [mon, setMon] = useState<SampleMon | null>(null);
  const [ev, setEv] = useState([252]);
  return (
    <Section id="forms" label="Primitives" title="Form controls">
      <div className="grid gap-6 lg:grid-cols-2">
        <Panel title="Text">
          <div className="flex flex-col gap-4">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="team-name">Team name</Label>
              <Input id="team-name" placeholder="Untitled team" defaultValue="Sand Offense" />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="nickname">Nickname (invalid)</Label>
              <Input
                id="nickname"
                aria-invalid
                aria-describedby="nickname-error"
                defaultValue="A name that is far too long"
              />
              <p id="nickname-error" className="text-xs text-danger">
                Nicknames are limited to 12 characters.
              </p>
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="notes">Notes</Label>
              <Textarea id="notes" placeholder="Lead with Garchomp, pivot on…" />
            </div>
          </div>
        </Panel>
        <Panel title="Choice">
          <div className="flex flex-col gap-4">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="nature">Nature</Label>
              <Select defaultValue="jolly">
                <SelectTrigger id="nature">
                  <SelectValue placeholder="Choose a nature" />
                </SelectTrigger>
                <SelectContent>
                  <SelectGroup>
                    <SelectLabel>Speed</SelectLabel>
                    <SelectItem value="jolly">Jolly (+Spe −SpA)</SelectItem>
                    <SelectItem value="timid">Timid (+Spe −Atk)</SelectItem>
                  </SelectGroup>
                  <SelectGroup>
                    <SelectLabel>Attack</SelectLabel>
                    <SelectItem value="adamant">Adamant (+Atk −SpA)</SelectItem>
                    <SelectItem value="brave">Brave (+Atk −Spe)</SelectItem>
                  </SelectGroup>
                </SelectContent>
              </Select>
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="tera">Tera type</Label>
              <Combobox
                id="tera"
                items={TYPE_SLUGS}
                value={type}
                onValueChange={setType}
                getKey={(slug) => slug}
                getLabel={typeLabel}
                renderItem={(slug) => <TypeBadge type={slug} />}
                renderValue={(slug) => <TypeBadge type={slug} size="sm" />}
                searchPlaceholder="Search types…"
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="pokemon-picker">Pokémon</Label>
              <Combobox
                id="pokemon-picker"
                items={MONS}
                value={mon}
                onValueChange={setMon}
                getKey={(m) => String(m.id)}
                getLabel={(m) => m.name}
                getKeywords={(m) => m.types}
                placeholder="Add a Pokémon"
                searchPlaceholder="Name or type…"
                emptyMessage="No Pokémon match."
                renderItem={(m) => (
                  <span className="flex w-full items-center gap-2">
                    <Sprite pokemonId={m.id} alt="" size={28} />
                    <span className="flex-1 truncate">{m.name}</span>
                    <span className="flex gap-1">
                      {m.types.map((t) => (
                        <TypeDot key={t} type={t} />
                      ))}
                    </span>
                  </span>
                )}
              />
            </div>
            <div className="flex flex-wrap items-center gap-6 pt-1">
              <div className="flex items-center gap-2">
                <Checkbox id="shiny" defaultChecked />
                <Label htmlFor="shiny">Shiny</Label>
              </div>
              <div className="flex items-center gap-2">
                <Checkbox id="partial" checked="indeterminate" />
                <Label htmlFor="partial">Some games</Label>
              </div>
              <div className="flex items-center gap-2">
                <Switch id="tera-switch" defaultChecked />
                <Label htmlFor="tera-switch">Terastallize</Label>
              </div>
              <div className="flex items-center gap-2">
                <Switch id="off-switch" disabled />
                <Label htmlFor="off-switch">Disabled</Label>
              </div>
            </div>
          </div>
        </Panel>
        <Panel title="Sliders">
          <div className="flex flex-col gap-5">
            <div className="flex flex-col gap-2">
              <div className="flex justify-between text-sm">
                <span className="text-muted">Attack EVs</span>
                <span className="numeric">{ev[0]}</span>
              </div>
              <Slider
                label="Attack EVs"
                value={ev}
                onValueChange={setEv}
                max={252}
                step={4}
                rangeClassName="bg-stat-atk"
              />
            </div>
            <div className="flex flex-col gap-2">
              <span className="text-sm text-muted">Base stat total range</span>
              <Slider
                label={['Minimum total', 'Maximum total']}
                defaultValue={[300, 600]}
                min={180}
                max={720}
              />
            </div>
          </div>
        </Panel>
      </div>
    </Section>
  );
}

function NavigationSection() {
  const [view, setView] = useState<'build' | 'analyze' | 'card'>('build');
  return (
    <Section id="navigation" label="Primitives" title="Navigation">
      <div className="grid gap-6 lg:grid-cols-2">
        <Panel title="Segmented control">
          <div className="flex flex-col items-start gap-4">
            <SegmentedControl
              aria-label="View"
              value={view}
              onValueChange={setView}
              options={[
                { value: 'build', label: 'Build' },
                { value: 'analyze', label: 'Analyze' },
                { value: 'card', label: 'Card' },
              ]}
            />
            <SegmentedControl
              aria-label="Size"
              size="sm"
              value={view}
              onValueChange={setView}
              options={[
                { value: 'build', label: 'Grid' },
                { value: 'analyze', label: 'List' },
                { value: 'card', label: 'Compact', disabled: true },
              ]}
            />
          </div>
        </Panel>
        <Panel title="Toggle group">
          <ToggleGroup type="multiple" defaultValue={['physical']} aria-label="Move category">
            <ToggleGroupItem value="physical">
              <CategoryIcon category="physical" aria-hidden />
              Physical
            </ToggleGroupItem>
            <ToggleGroupItem value="special">
              <CategoryIcon category="special" aria-hidden />
              Special
            </ToggleGroupItem>
            <ToggleGroupItem value="status">
              <CategoryIcon category="status" aria-hidden />
              Status
            </ToggleGroupItem>
          </ToggleGroup>
        </Panel>
        <div className="lg:col-span-2">
          <Panel title="Tabs">
            <Tabs defaultValue="moves">
              <TabsList>
                <TabsTrigger value="moves">Moves</TabsTrigger>
                <TabsTrigger value="abilities">Abilities</TabsTrigger>
                <TabsTrigger value="evs">EVs &amp; IVs</TabsTrigger>
                <TabsTrigger value="locked" disabled>
                  Locked
                </TabsTrigger>
              </TabsList>
              <TabsContent value="moves" className="text-muted">
                Four move slots with type, category, power and PP.
              </TabsContent>
              <TabsContent value="abilities" className="text-muted">
                Ability cards with descriptions.
              </TabsContent>
              <TabsContent value="evs" className="text-muted">
                Sliders and the budget meter.
              </TabsContent>
            </Tabs>
          </Panel>
        </div>
      </div>
    </Section>
  );
}

function OverlaysSection() {
  const [sort, setSort] = useState('dex');
  const [showForms, setShowForms] = useState(true);
  return (
    <Section id="overlays" label="Primitives" title="Overlays">
      <Panel>
        <div className="flex flex-wrap items-center gap-3">
          <Dialog>
            <DialogTrigger asChild>
              <Button variant="outline">Open dialog</Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Delete team?</DialogTitle>
                <DialogDescription>
                  “Sand Offense” and its six members will be removed from this device.
                </DialogDescription>
              </DialogHeader>
              <DialogFooter>
                <DialogClose asChild>
                  <Button variant="ghost">Cancel</Button>
                </DialogClose>
                <DialogClose asChild>
                  <Button variant="danger">Delete team</Button>
                </DialogClose>
              </DialogFooter>
            </DialogContent>
          </Dialog>

          {(['left', 'right', 'bottom'] as const).map((side) => (
            <Sheet key={side}>
              <SheetTrigger asChild>
                <Button variant="outline">Sheet ({side})</Button>
              </SheetTrigger>
              <SheetContent side={side}>
                <SheetHeader>
                  <SheetTitle>Filters</SheetTitle>
                  <SheetDescription>Narrow the Pokédex for this game.</SheetDescription>
                </SheetHeader>
                <div className="flex flex-wrap gap-1.5">
                  {TYPE_SLUGS.map((t) => (
                    <TypeBadge key={t} type={t} size="sm" />
                  ))}
                </div>
                <SheetFooter>
                  <Button variant="primary">Show 400 results</Button>
                </SheetFooter>
              </SheetContent>
            </Sheet>
          ))}

          <Popover>
            <PopoverTrigger asChild>
              <Button variant="outline">Popover</Button>
            </PopoverTrigger>
            <PopoverContent>
              <div className="flex flex-col gap-3">
                <SectionLabel>Share link</SectionLabel>
                <div className="flex gap-2">
                  <Input aria-label="Share link" readOnly value="sixfold.app/s/x7Kq2" />
                  <IconButton label="Copy link" icon={<CopyIcon />} variant="secondary" />
                </div>
              </div>
            </PopoverContent>
          </Popover>

          <Tooltip>
            <TooltipTrigger asChild>
              <Button variant="ghost">Hover or focus me</Button>
            </TooltipTrigger>
            <TooltipContent>
              Open command palette <Kbd>Ctrl K</Kbd>
            </TooltipContent>
          </Tooltip>

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <IconButton label="More actions" icon={<MoreHorizontalIcon />} variant="outline" />
            </DropdownMenuTrigger>
            <DropdownMenuContent>
              <DropdownMenuLabel>Team</DropdownMenuLabel>
              <DropdownMenuItem>
                <CopyIcon aria-hidden />
                Duplicate
                <DropdownMenuShortcut>Ctrl D</DropdownMenuShortcut>
              </DropdownMenuItem>
              <DropdownMenuItem>
                <Share2Icon aria-hidden />
                Share
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuCheckboxItem checked={showForms} onCheckedChange={setShowForms}>
                Show alternate forms
              </DropdownMenuCheckboxItem>
              <DropdownMenuSeparator />
              <DropdownMenuLabel>Sort by</DropdownMenuLabel>
              <DropdownMenuRadioGroup value={sort} onValueChange={setSort}>
                <DropdownMenuRadioItem value="dex">Dex number</DropdownMenuRadioItem>
                <DropdownMenuRadioItem value="bst">Base stat total</DropdownMenuRadioItem>
              </DropdownMenuRadioGroup>
              <DropdownMenuSeparator />
              <DropdownMenuItem variant="danger">
                <Trash2Icon aria-hidden />
                Delete
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </Panel>
    </Section>
  );
}

function FeedbackSection() {
  const [evs, setEvs] = useState(508);
  const [total, setTotal] = useState(600);
  return (
    <Section id="feedback" label="Primitives" title="Feedback">
      <div className="grid gap-6 lg:grid-cols-2">
        <Panel title="Toasts">
          <div className="flex flex-wrap gap-2">
            <Button onClick={() => toast('Team saved')}>Default</Button>
            <Button onClick={() => toast.success('Copied share link')}>Success</Button>
            <Button
              onClick={() =>
                toast.error('Could not export PNG', { description: 'A sprite failed to load.' })
              }
            >
              Error
            </Button>
            <Button
              onClick={() =>
                toast('Garchomp removed', {
                  action: { label: 'Undo', onClick: () => toast.success('Restored') },
                })
              }
            >
              With action
            </Button>
          </div>
        </Panel>
        <Panel title="Budget meter">
          <div className="flex flex-col gap-4">
            <Meter label="EVs" value={evs} max={510} />
            <div className="flex gap-2">
              <Button size="sm" onClick={() => setEvs((v) => v - 6)}>
                −6
              </Button>
              <Button size="sm" onClick={() => setEvs(510)}>
                Fill
              </Button>
              <Button size="sm" onClick={() => setEvs((v) => v + 6)}>
                +6
              </Button>
            </div>
          </div>
        </Panel>
        <Panel title="Number ticker">
          <div className="flex items-center gap-4">
            <span className="flex items-baseline gap-2">
              <SectionLabel>BST</SectionLabel>
              <NumberTicker value={total} className="text-2xl font-semibold" />
            </span>
            <Button size="sm" onClick={() => setTotal((v) => (v === 600 ? 405 : 600))}>
              Toggle
            </Button>
          </div>
        </Panel>
        <Panel title="Loading">
          <div aria-busy="true" aria-label="Loading Pokémon" className="flex items-center gap-3">
            <Skeleton className="size-12 rounded-lg" />
            <div className="flex flex-1 flex-col gap-2">
              <Skeleton className="h-4 w-1/2" />
              <Skeleton className="h-3 w-1/3" />
            </div>
          </div>
        </Panel>
        <div className="lg:col-span-2">
          <EmptyState
            icon={<UsersIcon />}
            title="No Pokémon yet"
            description="Pick a game, then add up to six Pokémon from the Pokédex."
            action={
              <Button variant="primary">
                <PlusIcon aria-hidden />
                Add Pokémon
              </Button>
            }
          />
        </div>
      </div>
    </Section>
  );
}

function PokemonSection() {
  const [compare, setCompare] = useState(true);
  return (
    <Section id="pokemon" label="Domain" title="Pokémon data">
      <div className="grid gap-6 lg:grid-cols-2">
        <Panel title="Stat bars (Jolly)">
          <div className="flex flex-col gap-2">
            {STAT_TOKENS.map((stat) => (
              <StatBar
                key={stat}
                stat={stat}
                value={GARCHOMP[stat]}
                nature={stat === 'spe' ? 'up' : stat === 'spa' ? 'down' : null}
              />
            ))}
          </div>
        </Panel>
        <Panel title="Stat hexagon">
          <div className="flex flex-col items-center gap-3">
            <StatHex
              label="Garchomp base stats"
              values={GARCHOMP}
              max={160}
              nature={{ spe: 'up', spa: 'down' }}
              {...(compare ? { compare: GABITE, compareLabel: 'Gabite' } : {})}
            />
            <div className="flex items-center gap-2">
              <Switch id="compare" checked={compare} onCheckedChange={setCompare} />
              <Label htmlFor="compare">Compare with Gabite</Label>
            </div>
          </div>
        </Panel>
        <Panel title="Sprites (artwork → home → front → silhouette)">
          <ScrollArea className="w-full">
            <div className="flex gap-4 pb-3">
              {MONS.map((m) => (
                <figure key={m.id} className="flex w-24 shrink-0 flex-col items-center gap-1">
                  <Sprite pokemonId={m.id} alt={m.name} size={88} />
                  <figcaption className="flex flex-col items-center">
                    <DexNumber value={m.id} />
                    <span className="max-w-24 truncate text-xs">{m.name}</span>
                  </figcaption>
                </figure>
              ))}
              <figure className="flex w-24 shrink-0 flex-col items-center gap-1">
                <Sprite pokemonId={445} alt="Shiny Garchomp" size={88} shiny />
                <figcaption className="text-xs">Shiny</figcaption>
              </figure>
            </div>
          </ScrollArea>
        </Panel>
        <Panel title="Marks">
          <div className="flex flex-col gap-4">
            <div className="flex flex-wrap items-center gap-2">
              <GameBadge name="Pokémon Scarlet" shortName="Scarlet" accent="#F34134" />
              <GameBadge name="Pokémon Violet" shortName="Violet" accent="#8334B7" />
              <GameBadge name="Pokémon Legends: Z-A" shortName="Z-A" accent="#4CC38A" />
            </div>
            <div className="flex items-center gap-4 text-sm">
              <span className="flex items-center gap-1.5">
                <CategoryIcon category="physical" /> Physical
              </span>
              <span className="flex items-center gap-1.5">
                <CategoryIcon category="special" /> Special
              </span>
              <span className="flex items-center gap-1.5">
                <CategoryIcon category="status" /> Status
              </span>
            </div>
            <div className="flex items-center gap-2">
              {TYPE_SLUGS.map((t) => (
                <TypeDot key={t} type={t} />
              ))}
            </div>
          </div>
        </Panel>
      </div>
    </Section>
  );
}

function SurfacesSection() {
  return (
    <Section id="surfaces" label="Tokens" title="Surfaces">
      <div className="grid gap-6 sm:grid-cols-3">
        {(['raised', 'overlay', 'modal'] as const).map((elevation) => (
          <div
            key={elevation}
            className="grid h-28 place-items-center rounded-lg border border-subtle bg-overlay text-sm text-muted"
            style={{ boxShadow: `var(--shadow-${elevation})` }}
          >
            shadow-{elevation}
          </div>
        ))}
      </div>
      <div
        data-theme="dark"
        className="bg-noise relative mt-6 flex aspect-[1200/630] max-w-3xl flex-col justify-between overflow-hidden rounded-xl border border-subtle bg-bg p-8 text-fg"
      >
        <div className="flex items-center justify-between">
          <div>
            <SectionLabel>Team card</SectionLabel>
            <p className="mt-1 text-2xl font-semibold tracking-heading">Sand Offense</p>
          </div>
          <GameBadge name="Pokémon Scarlet" shortName="Scarlet" accent="#F34134" />
        </div>
        <div className="flex gap-4">
          {MONS.slice(0, 6).map((m) => (
            <Sprite key={m.id} pokemonId={m.id} alt={m.name} size={72} />
          ))}
        </div>
        <p className="text-xs text-muted">bg-noise · always dark</p>
      </div>
    </Section>
  );
}

// ---------------------------------------------------------------------------------------------
// Page
// ---------------------------------------------------------------------------------------------

const NAV = [
  ['colour', 'Colour'],
  ['types', 'Types'],
  ['effectiveness', 'Effectiveness'],
  ['type-scale', 'Typography'],
  ['buttons', 'Buttons'],
  ['badges', 'Badges'],
  ['forms', 'Forms'],
  ['navigation', 'Navigation'],
  ['overlays', 'Overlays'],
  ['feedback', 'Feedback'],
  ['pokemon', 'Pokémon'],
  ['surfaces', 'Surfaces'],
] as const;

function GalleryPage() {
  const theme = useTheme();
  return (
    <UiProvider>
      <div className="min-h-dvh">
        <header className="sticky top-0 z-40 border-b border-subtle bg-bg/85 backdrop-blur-md">
          <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-4 px-6">
            <div className="flex items-baseline gap-3">
              <span className="text-md font-semibold tracking-heading">Field Lab</span>
              <span className="text-sm text-muted">Sixfold design system</span>
            </div>
            <SegmentedControl
              aria-label="Theme"
              size="sm"
              value={theme}
              onValueChange={setTheme}
              options={[
                { value: 'light', label: 'Light', icon: <SunIcon aria-hidden /> },
                { value: 'dark', label: 'Dark', icon: <MoonIcon aria-hidden /> },
              ]}
            />
          </div>
        </header>
        <div className="mx-auto flex max-w-6xl gap-10 px-6 py-10">
          <nav
            aria-label="Gallery sections"
            className="sticky top-24 hidden h-fit w-36 shrink-0 lg:block"
          >
            <ul className="flex flex-col gap-1 text-sm">
              {NAV.map(([id, label]) => (
                <li key={id}>
                  <a
                    href={`#${id}`}
                    className="block rounded-sm px-2 py-1 text-muted transition-colors duration-120 hover:bg-surface-2 hover:text-fg"
                  >
                    {label}
                  </a>
                </li>
              ))}
            </ul>
          </nav>
          <main className="flex min-w-0 flex-1 flex-col gap-16">
            <div>
              <h1 className="text-3xl font-semibold">Field Lab</h1>
              <p className="mt-2 max-w-2xl text-md text-muted">
                Precise, instrument-like, colour carries meaning. Every component in both themes;
                use the switch above to compare.
              </p>
            </div>
            <ColourSection />
            <TypesSection theme={theme} />
            <EffectivenessSection />
            <TypographySection />
            <ButtonsSection />
            <BadgesSection />
            <FormsSection />
            <NavigationSection />
            <OverlaysSection />
            <FeedbackSection />
            <PokemonSection />
            <SurfacesSection />
          </main>
        </div>
      </div>
    </UiProvider>
  );
}

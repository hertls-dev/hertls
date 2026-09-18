import { useDeferredValue, useEffect, useMemo, useState } from 'react';
import type { DesignVariable, FigmaVariableScope, TokenLibrary, VariableCollection } from '../../domain/types';
import { asAlias, findVariableValue } from '../../lib/derive';
import type { AppCopy } from '../../i18n';
import { Disclosure } from '../../shared/ui/Disclosure';
import { TokenFilterBar } from '../../shared/ui/TokenFilterBar';
import { TokenSelect } from '../../shared/ui/TokenSelect';
import { Button } from '@/components/ui/button';

interface ComponentTokenDefinition {
  name: string;
  description: string;
  scopes: FigmaVariableScope[];
  /** Component tokens alias the consumable tier: Semantic or Brand. */
  source: 'Semantic' | 'Brand';
  target: string;
  /**
   * Why no component spec reaches for this one.
   *
   * Some values exist for prototyping and for code rather than for a variant — hover and pressed
   * are interaction states, not props, and the review checklist rejects modelling them as variants.
   * Others are spacing between *instances*, applied when a designer assembles a list or a tree out
   * of the parts the library ships. Either way the token is real; what would be wrong is an
   * orphan nobody meant, which is what this field exists to tell apart.
   */
  standalone?: string;
}

function serviceComponentTokens(family: string, label: string): ComponentTokenDefinition[] {
  return [
    { name: `${family}/base/bg`, description: `${label} card surface.`, scopes: ['FRAME_FILL', 'SHAPE_FILL'], source: 'Semantic', target: 'color/surface/raised' },
    { name: `${family}/base/fg`, description: `${label} title.`, scopes: ['TEXT_FILL'], source: 'Semantic', target: 'color/content/primary' },
    { name: `${family}/base/fg-secondary`, description: `${label} supporting text.`, scopes: ['TEXT_FILL'], source: 'Semantic', target: 'color/content/secondary' },
    { name: `${family}/base/border`, description: `${label} border.`, scopes: ['STROKE_COLOR'], source: 'Semantic', target: 'color/border/subtle' },
    { name: `${family}/base/border-width`, description: `${label} border thickness.`, scopes: ['STROKE_FLOAT'], source: 'Semantic', target: 'border-width/component/default' },
    { name: `${family}/base/radius`, description: `${label} corner radius.`, scopes: ['CORNER_RADIUS'], source: 'Semantic', target: 'radius/component/md' },
    { name: `${family}/base/padding`, description: `${label} padding.`, scopes: ['GAP'], source: 'Semantic', target: 'space/component/padding-md' },
    { name: `${family}/base/gap`, description: `${label} internal gap.`, scopes: ['GAP'], source: 'Semantic', target: 'space/component/gap-sm' },
    { name: `${family}/base/font-size-title`, description: `${label} title size.`, scopes: ['FONT_SIZE'], source: 'Semantic', target: 'font-size/body/md' },
    { name: `${family}/base/font-size-body`, description: `${label} body size.`, scopes: ['FONT_SIZE'], source: 'Semantic', target: 'font-size/body/sm' },
    { name: `${family}/base/elevation`, description: `${label} elevation level.`, scopes: ['EFFECT_FLOAT'], source: 'Semantic', target: 'elevation/surface/raised' }
  ];
}

/**
 * The component layer stays intentionally narrow: it exists only for components whose
 * internals are reused often enough that a designer would otherwise re-pick the same
 * semantic token by hand every time. Anything a single instance needs stays an override.
 */
export const COMPONENT_DEFINITIONS: ComponentTokenDefinition[] = [
  // Button
  { name: 'button/primary/bg', description: 'Primary button background.', scopes: ['FRAME_FILL', 'SHAPE_FILL'], source: 'Semantic', target: 'color/action/primary/bg' },
  { name: 'button/primary/fg', description: 'Primary button label and icon.', scopes: ['TEXT_FILL'], source: 'Semantic', target: 'color/action/primary/fg' },
  { name: 'button/primary/bg-hover', description: 'Primary button hover background.', scopes: ['FRAME_FILL', 'SHAPE_FILL'], source: 'Semantic', target: 'color/action/primary/hover', standalone: 'Hover is an interaction state, not a prop — it exists for prototyping and for code.' },
  { name: 'button/primary/bg-pressed', description: 'Primary button pressed background.', scopes: ['FRAME_FILL', 'SHAPE_FILL'], source: 'Semantic', target: 'color/action/primary/pressed', standalone: 'Pressed is an interaction state, not a prop.' },
  { name: 'button/primary/bg-disabled', description: 'Primary button disabled background.', scopes: ['FRAME_FILL', 'SHAPE_FILL'], source: 'Semantic', target: 'color/action/primary/disabled' },
  { name: 'button/secondary/bg', description: 'Secondary button background.', scopes: ['FRAME_FILL', 'SHAPE_FILL'], source: 'Semantic', target: 'color/action/secondary/bg' },
  { name: 'button/secondary/fg', description: 'Secondary button label and icon.', scopes: ['TEXT_FILL'], source: 'Semantic', target: 'color/action/secondary/fg' },
  { name: 'button/danger/bg', description: 'Destructive button background.', scopes: ['FRAME_FILL', 'SHAPE_FILL'], source: 'Semantic', target: 'color/action/danger/bg' },
  { name: 'button/danger/fg', description: 'Destructive button label and icon.', scopes: ['TEXT_FILL'], source: 'Semantic', target: 'color/action/danger/fg' },
  { name: 'button/base/border-focus', description: 'Button focus ring colour.', scopes: ['STROKE_COLOR'], source: 'Semantic', target: 'color/border/focus', standalone: 'The focus ring is drawn by the browser and by a prototype, never by a variant.' },
  { name: 'button/base/radius', description: 'Button corner radius.', scopes: ['CORNER_RADIUS'], source: 'Semantic', target: 'radius/component/md' },
  { name: 'button/base/padding-x', description: 'Button horizontal padding.', scopes: ['GAP'], source: 'Semantic', target: 'space/component/padding-md' },
  { name: 'button/base/gap', description: 'Gap between button icon and label.', scopes: ['GAP'], source: 'Semantic', target: 'space/component/gap-xs' },
  { name: 'button/base/height', description: 'Button height.', scopes: ['WIDTH_HEIGHT'], source: 'Semantic', target: 'size/control/md' },
  { name: 'button/base/font-size', description: 'Button label size.', scopes: ['FONT_SIZE'], source: 'Semantic', target: 'font-size/body/md' },
  { name: 'button/base/border-width-focus', description: 'Button focus ring thickness.', scopes: ['STROKE_FLOAT'], source: 'Semantic', target: 'border-width/component/focus', standalone: 'Thickness of that same focus ring.' },

  // Button types antd exposes that the base set did not cover: a bordered default, a text
  // button and a link button. Dashed reuses the default tokens and changes only the dash.
  { name: 'button/secondary/border', description: 'Default button border.', scopes: ['STROKE_COLOR'], source: 'Semantic', target: 'color/border/default' },
  { name: 'button/text/bg', description: 'Text button background.', scopes: ['FRAME_FILL', 'SHAPE_FILL'], source: 'Semantic', target: 'color/action/ghost/bg', standalone: 'A text button has no fill at rest; this is what a prototype paints on hover.' },
  { name: 'button/text/fg', description: 'Text button label.', scopes: ['TEXT_FILL'], source: 'Semantic', target: 'color/action/ghost/fg' },
  { name: 'button/link/fg', description: 'Link button label.', scopes: ['TEXT_FILL'], source: 'Semantic', target: 'color/content/link' },
  { name: 'button/base/fg-disabled', description: 'Disabled button label, on every type.', scopes: ['TEXT_FILL'], source: 'Semantic', target: 'color/content/disabled' },
  { name: 'button/base/border-disabled', description: 'Disabled button border.', scopes: ['STROKE_COLOR'], source: 'Semantic', target: 'color/border/disabled' },
  { name: 'button/base/icon-size', description: 'Button icon box at the default size.', scopes: ['WIDTH_HEIGHT'], source: 'Semantic', target: 'size/icon/md' },

  // The size axis. button/base/* is the middle size, so only large and small need their own.
  { name: 'button/size-lg/height', description: 'Large button height.', scopes: ['WIDTH_HEIGHT'], source: 'Semantic', target: 'size/control/lg' },
  { name: 'button/size-lg/padding-x', description: 'Large button horizontal padding.', scopes: ['GAP'], source: 'Semantic', target: 'space/component/padding-lg' },
  { name: 'button/size-lg/font-size', description: 'Large button label size.', scopes: ['FONT_SIZE'], source: 'Semantic', target: 'font-size/body/lg' },
  { name: 'button/size-lg/icon-size', description: 'Large button icon box.', scopes: ['WIDTH_HEIGHT'], source: 'Semantic', target: 'size/icon/lg' },
  { name: 'button/size-sm/height', description: 'Small button height.', scopes: ['WIDTH_HEIGHT'], source: 'Semantic', target: 'size/control/sm' },
  { name: 'button/size-sm/padding-x', description: 'Small button horizontal padding.', scopes: ['GAP'], source: 'Semantic', target: 'space/component/padding-sm' },
  { name: 'button/size-sm/font-size', description: 'Small button label size.', scopes: ['FONT_SIZE'], source: 'Semantic', target: 'font-size/body/sm' },
  { name: 'button/size-sm/icon-size', description: 'Small button icon box.', scopes: ['WIDTH_HEIGHT'], source: 'Semantic', target: 'size/icon/sm' },

  // Input
  { name: 'input/base/bg', description: 'Input background.', scopes: ['FRAME_FILL', 'SHAPE_FILL'], source: 'Semantic', target: 'color/input/bg' },
  { name: 'input/base/fg', description: 'Input value text.', scopes: ['TEXT_FILL'], source: 'Semantic', target: 'color/input/fg', standalone: 'The colour of a value that has been typed. The sample shows a placeholder.' },
  { name: 'input/base/fg-placeholder', description: 'Input placeholder text.', scopes: ['TEXT_FILL'], source: 'Semantic', target: 'color/input/placeholder' },
  { name: 'input/base/border', description: 'Input border.', scopes: ['STROKE_COLOR'], source: 'Semantic', target: 'color/input/border' },
  { name: 'input/base/border-focus', description: 'Focused input border.', scopes: ['STROKE_COLOR'], source: 'Semantic', target: 'color/input/focus', standalone: 'Focus is an interaction state, not a prop.' },
  { name: 'input/base/border-error', description: 'Invalid input border.', scopes: ['STROKE_COLOR'], source: 'Semantic', target: 'color/input/error' },
  { name: 'input/base/bg-disabled', description: 'Disabled input background.', scopes: ['FRAME_FILL', 'SHAPE_FILL'], source: 'Semantic', target: 'color/input/disabled-bg' },
  { name: 'input/base/fg-disabled', description: 'Disabled input text.', scopes: ['TEXT_FILL'], source: 'Semantic', target: 'color/input/disabled-fg' },
  { name: 'input/base/radius', description: 'Input corner radius.', scopes: ['CORNER_RADIUS'], source: 'Semantic', target: 'radius/component/md' },
  { name: 'input/base/padding-x', description: 'Input horizontal padding.', scopes: ['GAP'], source: 'Semantic', target: 'space/component/padding-sm' },
  { name: 'input/base/height', description: 'Input height.', scopes: ['WIDTH_HEIGHT'], source: 'Semantic', target: 'size/control/md' },
  { name: 'input/base/font-size', description: 'Input value size.', scopes: ['FONT_SIZE'], source: 'Semantic', target: 'font-size/body/md' },
  { name: 'input/base/border-width', description: 'Input border thickness.', scopes: ['STROKE_FLOAT'], source: 'Semantic', target: 'border-width/component/default' },

  // The size axis, same shape as the button's.
  { name: 'input/base/gap', description: 'Gap between an input affix and its value.', scopes: ['GAP'], source: 'Semantic', target: 'space/component/gap-xs' },
  { name: 'input/base/icon-size', description: 'Input affix icon box at the default size.', scopes: ['WIDTH_HEIGHT'], source: 'Semantic', target: 'size/icon/md' },
  { name: 'input/size-lg/height', description: 'Large input height.', scopes: ['WIDTH_HEIGHT'], source: 'Semantic', target: 'size/control/lg' },
  { name: 'input/size-lg/padding-x', description: 'Large input horizontal padding.', scopes: ['GAP'], source: 'Semantic', target: 'space/component/padding-md' },
  { name: 'input/size-lg/font-size', description: 'Large input value size.', scopes: ['FONT_SIZE'], source: 'Semantic', target: 'font-size/body/lg' },
  { name: 'input/size-lg/icon-size', description: 'Large input affix icon box.', scopes: ['WIDTH_HEIGHT'], source: 'Semantic', target: 'size/icon/lg' },
  { name: 'input/size-sm/height', description: 'Small input height.', scopes: ['WIDTH_HEIGHT'], source: 'Semantic', target: 'size/control/sm' },
  { name: 'input/size-sm/padding-x', description: 'Small input horizontal padding.', scopes: ['GAP'], source: 'Semantic', target: 'space/component/padding-xs' },
  { name: 'input/size-sm/font-size', description: 'Small input value size.', scopes: ['FONT_SIZE'], source: 'Semantic', target: 'font-size/body/sm' },
  { name: 'input/size-sm/icon-size', description: 'Small input affix icon box.', scopes: ['WIDTH_HEIGHT'], source: 'Semantic', target: 'size/icon/sm' },

  // Card
  { name: 'card/base/bg', description: 'Card background.', scopes: ['FRAME_FILL', 'SHAPE_FILL'], source: 'Semantic', target: 'color/surface/raised' },
  { name: 'card/base/fg', description: 'Card body text.', scopes: ['TEXT_FILL'], source: 'Semantic', target: 'color/content/primary', standalone: 'Superseded inside the component by fg-title and fg-body; kept as the role a card body text takes.' },
  { name: 'card/base/border', description: 'Card border.', scopes: ['STROKE_COLOR'], source: 'Semantic', target: 'color/border/subtle' },
  { name: 'card/base/radius', description: 'Card corner radius.', scopes: ['CORNER_RADIUS'], source: 'Semantic', target: 'radius/component/lg' },
  { name: 'card/base/padding', description: 'Card padding.', scopes: ['GAP'], source: 'Semantic', target: 'space/component/padding-md' },
  { name: 'card/base/gap', description: 'Gap between card blocks.', scopes: ['GAP'], source: 'Semantic', target: 'space/component/gap-md' },
  { name: 'card/base/border-width', description: 'Card border thickness.', scopes: ['STROKE_FLOAT'], source: 'Semantic', target: 'border-width/component/default' },
  { name: 'card/base/elevation', description: 'Card elevation level.', scopes: ['EFFECT_FLOAT'], source: 'Semantic', target: 'elevation/surface/raised' },

  { name: 'card/base/fg-title', description: 'Card title text.', scopes: ['TEXT_FILL'], source: 'Semantic', target: 'color/content/primary' },
  { name: 'card/base/fg-body', description: 'Card supporting text.', scopes: ['TEXT_FILL'], source: 'Semantic', target: 'color/content/secondary' },
  { name: 'card/base/font-size-title', description: 'Card title size.', scopes: ['FONT_SIZE'], source: 'Semantic', target: 'font-size/heading/sm' },
  { name: 'card/base/font-size-body', description: 'Card body size.', scopes: ['FONT_SIZE'], source: 'Semantic', target: 'font-size/body/md' },
  { name: 'card/size-sm/padding', description: 'Small card padding.', scopes: ['GAP'], source: 'Semantic', target: 'space/component/padding-sm' },
  { name: 'card/size-sm/gap', description: 'Small card gap.', scopes: ['GAP'], source: 'Semantic', target: 'space/component/gap-sm' },

  // antd's `danger` is a boolean that sits beside `type`, not a seventh type, so the danger
  // roles have to cover a filled button and a bordered or bare one separately.
  { name: 'button/base/bg-disabled', description: 'Disabled background of a button that is not primary.', scopes: ['FRAME_FILL', 'SHAPE_FILL'], source: 'Semantic', target: 'color/action/secondary/disabled' },
  { name: 'button/base/border-width', description: 'Resting border width of a bordered button.', scopes: ['STROKE_FLOAT'], source: 'Semantic', target: 'border-width/component/default' },
  { name: 'button/danger/border', description: 'Border of a bordered danger button.', scopes: ['STROKE_COLOR'], source: 'Semantic', target: 'color/status/danger/border' },
  { name: 'button/danger/fg-subtle', description: 'Label of a danger button that carries no danger fill.', scopes: ['TEXT_FILL'], source: 'Semantic', target: 'color/status/danger/fg' },

  // Tag. The colour presets map onto the status roles rather than inventing a parallel palette.
  { name: 'tag/base/radius', description: 'Tag corner radius.', scopes: ['CORNER_RADIUS'], source: 'Semantic', target: 'radius/component/sm' },
  { name: 'tag/base/padding-x', description: 'Tag horizontal padding.', scopes: ['GAP'], source: 'Semantic', target: 'space/component/padding-sm' },
  { name: 'tag/base/padding-y', description: 'Tag vertical padding — a tag hugs instead of taking a control height.', scopes: ['GAP'], source: 'Semantic', target: 'space/component/padding-xs' },
  { name: 'tag/base/gap', description: 'Gap between a tag label and its close affordance.', scopes: ['GAP'], source: 'Semantic', target: 'space/component/gap-xs' },
  { name: 'tag/base/font-size', description: 'Tag label size.', scopes: ['FONT_SIZE'], source: 'Semantic', target: 'font-size/body/sm' },
  { name: 'tag/base/border-width', description: 'Tag border width when bordered.', scopes: ['STROKE_FLOAT'], source: 'Semantic', target: 'border-width/component/default' },
  { name: 'tag/base/icon-size', description: 'Tag close icon box.', scopes: ['WIDTH_HEIGHT'], source: 'Semantic', target: 'size/icon/sm' },
  { name: 'tag/neutral/bg', description: 'Background of a neutral tag.', scopes: ['FRAME_FILL', 'SHAPE_FILL'], source: 'Semantic', target: 'color/status/neutral/bg' },
  { name: 'tag/neutral/fg', description: 'Label of a neutral tag.', scopes: ['TEXT_FILL'], source: 'Semantic', target: 'color/status/neutral/fg' },
  { name: 'tag/neutral/border', description: 'Border of a neutral tag.', scopes: ['STROKE_COLOR'], source: 'Semantic', target: 'color/status/neutral/border' },
  { name: 'tag/success/bg', description: 'Background of a success tag.', scopes: ['FRAME_FILL', 'SHAPE_FILL'], source: 'Semantic', target: 'color/status/success/bg' },
  { name: 'tag/success/fg', description: 'Label of a success tag.', scopes: ['TEXT_FILL'], source: 'Semantic', target: 'color/status/success/fg' },
  { name: 'tag/success/border', description: 'Border of a success tag.', scopes: ['STROKE_COLOR'], source: 'Semantic', target: 'color/status/success/border' },
  { name: 'tag/warning/bg', description: 'Background of a warning tag.', scopes: ['FRAME_FILL', 'SHAPE_FILL'], source: 'Semantic', target: 'color/status/warning/bg' },
  { name: 'tag/warning/fg', description: 'Label of a warning tag.', scopes: ['TEXT_FILL'], source: 'Semantic', target: 'color/status/warning/fg' },
  { name: 'tag/warning/border', description: 'Border of a warning tag.', scopes: ['STROKE_COLOR'], source: 'Semantic', target: 'color/status/warning/border' },
  { name: 'tag/danger/bg', description: 'Background of a danger tag.', scopes: ['FRAME_FILL', 'SHAPE_FILL'], source: 'Semantic', target: 'color/status/danger/bg' },
  { name: 'tag/danger/fg', description: 'Label of a danger tag.', scopes: ['TEXT_FILL'], source: 'Semantic', target: 'color/status/danger/fg' },
  { name: 'tag/danger/border', description: 'Border of a danger tag.', scopes: ['STROKE_COLOR'], source: 'Semantic', target: 'color/status/danger/border' },
  { name: 'tag/info/bg', description: 'Background of an info tag.', scopes: ['FRAME_FILL', 'SHAPE_FILL'], source: 'Semantic', target: 'color/status/info/bg' },
  { name: 'tag/info/fg', description: 'Label of an info tag.', scopes: ['TEXT_FILL'], source: 'Semantic', target: 'color/status/info/fg' },
  { name: 'tag/info/border', description: 'Border of an info tag.', scopes: ['STROKE_COLOR'], source: 'Semantic', target: 'color/status/info/border' },
  { name: 'tag/featured/bg', description: 'Background of a featured tag.', scopes: ['FRAME_FILL', 'SHAPE_FILL'], source: 'Semantic', target: 'color/status/featured/bg' },
  { name: 'tag/featured/fg', description: 'Label of a featured tag.', scopes: ['TEXT_FILL'], source: 'Semantic', target: 'color/status/featured/fg' },
  { name: 'tag/featured/border', description: 'Border of a featured tag.', scopes: ['STROKE_COLOR'], source: 'Semantic', target: 'color/status/featured/border' },

  // Alert. antd calls the destructive type `error`; the token layer calls the role `danger`,
  // and the component token is where the two names meet.
  { name: 'alert/base/radius', description: 'Alert corner radius.', scopes: ['CORNER_RADIUS'], source: 'Semantic', target: 'radius/component/md' },
  { name: 'alert/base/padding-x', description: 'Alert horizontal padding.', scopes: ['GAP'], source: 'Semantic', target: 'space/component/padding-md' },
  { name: 'alert/base/padding-y', description: 'Alert vertical padding.', scopes: ['GAP'], source: 'Semantic', target: 'space/component/padding-sm' },
  { name: 'alert/base/gap', description: 'Gap between an alert icon and its message.', scopes: ['GAP'], source: 'Semantic', target: 'space/component/gap-sm' },
  { name: 'alert/base/font-size-title', description: 'Alert message size.', scopes: ['FONT_SIZE'], source: 'Semantic', target: 'font-size/body/md' },
  { name: 'alert/base/font-size-desc', description: 'Alert description size.', scopes: ['FONT_SIZE'], source: 'Semantic', target: 'font-size/body/sm' },
  { name: 'alert/base/icon-size', description: 'Alert leading icon box.', scopes: ['WIDTH_HEIGHT'], source: 'Semantic', target: 'size/icon/md' },
  { name: 'alert/base/border-width', description: 'Alert border width.', scopes: ['STROKE_FLOAT'], source: 'Semantic', target: 'border-width/component/default' },
  { name: 'alert/success/bg', description: 'Background of a success alert.', scopes: ['FRAME_FILL', 'SHAPE_FILL'], source: 'Semantic', target: 'color/status/success/bg' },
  { name: 'alert/success/fg', description: 'Text and icon of a success alert.', scopes: ['TEXT_FILL'], source: 'Semantic', target: 'color/status/success/fg' },
  { name: 'alert/success/border', description: 'Border of a success alert.', scopes: ['STROKE_COLOR'], source: 'Semantic', target: 'color/status/success/border' },
  { name: 'alert/info/bg', description: 'Background of an info alert.', scopes: ['FRAME_FILL', 'SHAPE_FILL'], source: 'Semantic', target: 'color/status/info/bg' },
  { name: 'alert/info/fg', description: 'Text and icon of an info alert.', scopes: ['TEXT_FILL'], source: 'Semantic', target: 'color/status/info/fg' },
  { name: 'alert/info/border', description: 'Border of an info alert.', scopes: ['STROKE_COLOR'], source: 'Semantic', target: 'color/status/info/border' },
  { name: 'alert/warning/bg', description: 'Background of a warning alert.', scopes: ['FRAME_FILL', 'SHAPE_FILL'], source: 'Semantic', target: 'color/status/warning/bg' },
  { name: 'alert/warning/fg', description: 'Text and icon of a warning alert.', scopes: ['TEXT_FILL'], source: 'Semantic', target: 'color/status/warning/fg' },
  { name: 'alert/warning/border', description: 'Border of a warning alert.', scopes: ['STROKE_COLOR'], source: 'Semantic', target: 'color/status/warning/border' },
  { name: 'alert/error/bg', description: 'Background of an error alert.', scopes: ['FRAME_FILL', 'SHAPE_FILL'], source: 'Semantic', target: 'color/status/danger/bg' },
  { name: 'alert/error/fg', description: 'Text and icon of an error alert.', scopes: ['TEXT_FILL'], source: 'Semantic', target: 'color/status/danger/fg' },
  { name: 'alert/error/border', description: 'Border of an error alert.', scopes: ['STROKE_COLOR'], source: 'Semantic', target: 'color/status/danger/border' },

  // Switch. The thumb travels by a bound inset rather than a hardcoded offset, so the track
  // geometry is three tokens rather than one control height.
  { name: 'switch/base/bg-off', description: 'Track of an unchecked switch.', scopes: ['FRAME_FILL', 'SHAPE_FILL'], source: 'Semantic', target: 'color/border/strong' },
  { name: 'switch/base/bg-on', description: 'Track of a checked switch.', scopes: ['FRAME_FILL', 'SHAPE_FILL'], source: 'Semantic', target: 'color/action/primary/bg' },
  { name: 'switch/base/bg-off-disabled', description: 'Track of a disabled unchecked switch.', scopes: ['FRAME_FILL', 'SHAPE_FILL'], source: 'Semantic', target: 'color/border/disabled' },
  { name: 'switch/base/bg-on-disabled', description: 'Track of a disabled checked switch.', scopes: ['FRAME_FILL', 'SHAPE_FILL'], source: 'Semantic', target: 'color/action/primary/disabled' },
  { name: 'switch/base/thumb', description: 'Switch thumb.', scopes: ['FRAME_FILL', 'SHAPE_FILL'], source: 'Semantic', target: 'color/content/inverse' },
  { name: 'switch/base/radius', description: 'Switch track and thumb are fully rounded.', scopes: ['CORNER_RADIUS'], source: 'Semantic', target: 'radius/component/pill' },
  { name: 'switch/base/inset', description: 'Inset between track and thumb.', scopes: ['GAP'], source: 'Semantic', target: 'size/toggle/inset' },
  { name: 'switch/size-md/track', description: 'Default switch track width.', scopes: ['WIDTH_HEIGHT'], source: 'Semantic', target: 'size/toggle/track-md' },
  { name: 'switch/size-md/height', description: 'Default switch track height.', scopes: ['WIDTH_HEIGHT'], source: 'Semantic', target: 'size/toggle/height-md' },
  { name: 'switch/size-md/thumb', description: 'Default switch thumb diameter.', scopes: ['WIDTH_HEIGHT'], source: 'Semantic', target: 'size/toggle/thumb-md' },
  { name: 'switch/size-sm/track', description: 'Small switch track width.', scopes: ['WIDTH_HEIGHT'], source: 'Semantic', target: 'size/toggle/track-sm' },
  { name: 'switch/size-sm/height', description: 'Small switch track height.', scopes: ['WIDTH_HEIGHT'], source: 'Semantic', target: 'size/toggle/height-sm' },
  { name: 'switch/size-sm/thumb', description: 'Small switch thumb diameter.', scopes: ['WIDTH_HEIGHT'], source: 'Semantic', target: 'size/toggle/thumb-sm' },

  // Checkbox
  { name: 'checkbox/base/size', description: 'Checkbox box.', scopes: ['WIDTH_HEIGHT'], source: 'Semantic', target: 'size/icon/sm' },
  { name: 'checkbox/base/radius', description: 'Checkbox corner radius.', scopes: ['CORNER_RADIUS'], source: 'Semantic', target: 'radius/component/sm' },
  { name: 'checkbox/base/bg', description: 'Unchecked checkbox surface.', scopes: ['FRAME_FILL', 'SHAPE_FILL'], source: 'Semantic', target: 'color/input/bg' },
  { name: 'checkbox/base/bg-checked', description: 'Checked checkbox surface.', scopes: ['FRAME_FILL', 'SHAPE_FILL'], source: 'Semantic', target: 'color/action/primary/bg' },
  { name: 'checkbox/base/bg-disabled', description: 'Disabled checkbox surface.', scopes: ['FRAME_FILL', 'SHAPE_FILL'], source: 'Semantic', target: 'color/input/disabled-bg' },
  { name: 'checkbox/base/border', description: 'Unchecked checkbox border.', scopes: ['STROKE_COLOR'], source: 'Semantic', target: 'color/input/border' },
  { name: 'checkbox/base/border-checked', description: 'Checked checkbox border.', scopes: ['STROKE_COLOR'], source: 'Semantic', target: 'color/action/primary/bg' },
  { name: 'checkbox/base/border-disabled', description: 'Disabled checkbox border.', scopes: ['STROKE_COLOR'], source: 'Semantic', target: 'color/border/disabled' },
  { name: 'checkbox/base/border-width', description: 'Checkbox border width.', scopes: ['STROKE_FLOAT'], source: 'Semantic', target: 'border-width/component/default' },
  { name: 'checkbox/base/mark', description: 'Checkbox tick.', scopes: ['FRAME_FILL', 'SHAPE_FILL'], source: 'Semantic', target: 'color/action/primary/fg' },
  { name: 'checkbox/base/mark-disabled', description: 'Tick of a disabled checked checkbox.', scopes: ['FRAME_FILL', 'SHAPE_FILL'], source: 'Semantic', target: 'color/content/disabled' },
  { name: 'checkbox/base/fg', description: 'Checkbox label.', scopes: ['TEXT_FILL'], source: 'Semantic', target: 'color/content/primary' },
  { name: 'checkbox/base/fg-disabled', description: 'Label of a disabled checkbox.', scopes: ['TEXT_FILL'], source: 'Semantic', target: 'color/content/disabled' },
  { name: 'checkbox/base/gap', description: 'Gap between a checkbox and its label.', scopes: ['GAP'], source: 'Semantic', target: 'space/component/gap-sm' },
  { name: 'checkbox/base/font-size', description: 'Checkbox label size.', scopes: ['FONT_SIZE'], source: 'Semantic', target: 'font-size/body/md' },

  // Radio. Same anatomy as the checkbox, with a pill radius and a dot instead of a tick.
  { name: 'radio/base/size', description: 'Radio box.', scopes: ['WIDTH_HEIGHT'], source: 'Semantic', target: 'size/icon/sm' },
  { name: 'radio/base/radius', description: 'A radio is fully rounded.', scopes: ['CORNER_RADIUS'], source: 'Semantic', target: 'radius/component/pill' },
  { name: 'radio/base/bg', description: 'Radio surface, checked or not.', scopes: ['FRAME_FILL', 'SHAPE_FILL'], source: 'Semantic', target: 'color/input/bg' },
  { name: 'radio/base/bg-disabled', description: 'Disabled radio surface.', scopes: ['FRAME_FILL', 'SHAPE_FILL'], source: 'Semantic', target: 'color/input/disabled-bg' },
  { name: 'radio/base/border', description: 'Unchecked radio border.', scopes: ['STROKE_COLOR'], source: 'Semantic', target: 'color/input/border' },
  { name: 'radio/base/border-checked', description: 'Checked radio border.', scopes: ['STROKE_COLOR'], source: 'Semantic', target: 'color/action/primary/bg' },
  { name: 'radio/base/border-disabled', description: 'Disabled radio border.', scopes: ['STROKE_COLOR'], source: 'Semantic', target: 'color/border/disabled' },
  { name: 'radio/base/border-width', description: 'Radio border width.', scopes: ['STROKE_FLOAT'], source: 'Semantic', target: 'border-width/component/default' },
  { name: 'radio/base/dot', description: 'Inner dot of a checked radio.', scopes: ['FRAME_FILL', 'SHAPE_FILL'], source: 'Semantic', target: 'color/action/primary/bg' },
  { name: 'radio/base/dot-disabled', description: 'Inner dot of a disabled checked radio.', scopes: ['FRAME_FILL', 'SHAPE_FILL'], source: 'Semantic', target: 'color/content/disabled' },
  { name: 'radio/base/fg', description: 'Radio label.', scopes: ['TEXT_FILL'], source: 'Semantic', target: 'color/content/primary' },
  { name: 'radio/base/fg-disabled', description: 'Label of a disabled radio.', scopes: ['TEXT_FILL'], source: 'Semantic', target: 'color/content/disabled' },
  { name: 'radio/base/gap', description: 'Gap between a radio and its label.', scopes: ['GAP'], source: 'Semantic', target: 'space/component/gap-sm' },
  { name: 'radio/base/font-size', description: 'Radio label size.', scopes: ['FONT_SIZE'], source: 'Semantic', target: 'font-size/body/md' },

  // Avatar. A circle or a square holding an initial, an icon or an image.
  { name: 'avatar/base/bg', description: 'Avatar background when it holds an initial rather than an image.', scopes: ['FRAME_FILL', 'SHAPE_FILL'], source: 'Semantic', target: 'color/action/secondary/bg' },
  { name: 'avatar/base/fg', description: 'Avatar initial.', scopes: ['TEXT_FILL'], source: 'Semantic', target: 'color/content/secondary' },
  { name: 'avatar/base/border', description: 'Avatar ring, used when avatars overlap.', scopes: ['STROKE_COLOR'], source: 'Semantic', target: 'color/surface/default', standalone: 'The ring an avatar wears only when avatars overlap, which is a composition.' },
  { name: 'avatar/base/border-width', description: 'Avatar ring thickness.', scopes: ['STROKE_FLOAT'], source: 'Semantic', target: 'border-width/component/emphasis', standalone: 'Thickness of that same ring.' },
  { name: 'avatar/base/radius', description: 'Corner radius of a square avatar.', scopes: ['CORNER_RADIUS'], source: 'Semantic', target: 'radius/component/md' },
  { name: 'avatar/base/radius-circle', description: 'A circular avatar is fully rounded.', scopes: ['CORNER_RADIUS'], source: 'Semantic', target: 'radius/component/pill' },
  { name: 'avatar/size-sm/size', description: 'Small avatar.', scopes: ['WIDTH_HEIGHT'], source: 'Semantic', target: 'size/control/sm' },
  { name: 'avatar/size-sm/font-size', description: 'Small avatar initial.', scopes: ['FONT_SIZE'], source: 'Semantic', target: 'font-size/body/sm' },
  { name: 'avatar/base/size', description: 'Default avatar.', scopes: ['WIDTH_HEIGHT'], source: 'Semantic', target: 'size/control/md' },
  { name: 'avatar/base/font-size', description: 'Default avatar initial.', scopes: ['FONT_SIZE'], source: 'Semantic', target: 'font-size/body/md' },
  { name: 'avatar/size-lg/size', description: 'Large avatar.', scopes: ['WIDTH_HEIGHT'], source: 'Semantic', target: 'size/control/lg' },
  { name: 'avatar/size-lg/font-size', description: 'Large avatar initial.', scopes: ['FONT_SIZE'], source: 'Semantic', target: 'font-size/body/lg' },

  // Badge. A count or a dot, on its own or pinned to something else.
  { name: 'badge/base/radius', description: 'A badge is fully rounded.', scopes: ['CORNER_RADIUS'], source: 'Semantic', target: 'radius/component/pill' },
  { name: 'badge/base/padding-x', description: 'Badge horizontal padding, so a three-digit count still reads.', scopes: ['GAP'], source: 'Semantic', target: 'space/component/padding-xs' },
  { name: 'badge/base/height', description: 'Badge height.', scopes: ['WIDTH_HEIGHT'], source: 'Semantic', target: 'size/icon/md' },
  { name: 'badge/base/font-size', description: 'Badge count size.', scopes: ['FONT_SIZE'], source: 'Semantic', target: 'font-size/body/sm' },
  { name: 'badge/base/dot-size', description: 'Badge dot, which carries no count.', scopes: ['WIDTH_HEIGHT'], source: 'Semantic', target: 'space/component/padding-sm' },
  // A count colour per status rather than one shared white: a yellow warning badge cannot carry
  // the same foreground a red one can, which is exactly what the bg/fg pairing rule is for.
  { name: 'badge/neutral/bg', description: 'Neutral badge background.', scopes: ['FRAME_FILL', 'SHAPE_FILL'], source: 'Semantic', target: 'color/status/neutral/fg' },
  { name: 'badge/neutral/fg', description: 'Neutral badge count.', scopes: ['TEXT_FILL'], source: 'Semantic', target: 'color/content/inverse' },
  { name: 'badge/success/bg', description: 'Success badge background.', scopes: ['FRAME_FILL', 'SHAPE_FILL'], source: 'Semantic', target: 'color/status/success/fg' },
  { name: 'badge/success/fg', description: 'Success badge count.', scopes: ['TEXT_FILL'], source: 'Semantic', target: 'color/content/inverse' },
  { name: 'badge/warning/bg', description: 'Warning badge background.', scopes: ['FRAME_FILL', 'SHAPE_FILL'], source: 'Semantic', target: 'color/status/warning/fg' },
  { name: 'badge/warning/fg', description: 'Warning badge count, dark because the surface under it is not.', scopes: ['TEXT_FILL'], source: 'Semantic', target: 'color/content/primary' },
  { name: 'badge/danger/bg', description: 'Danger badge background.', scopes: ['FRAME_FILL', 'SHAPE_FILL'], source: 'Semantic', target: 'color/action/danger/bg' },
  { name: 'badge/danger/fg', description: 'Danger badge count.', scopes: ['TEXT_FILL'], source: 'Semantic', target: 'color/action/danger/fg' },
  { name: 'badge/info/bg', description: 'Info badge background.', scopes: ['FRAME_FILL', 'SHAPE_FILL'], source: 'Semantic', target: 'color/status/info/fg' },
  { name: 'badge/info/fg', description: 'Info badge count.', scopes: ['TEXT_FILL'], source: 'Semantic', target: 'color/content/inverse' },

  // Divider
  { name: 'divider/base/color', description: 'Divider rule.', scopes: ['FRAME_FILL', 'SHAPE_FILL'], source: 'Semantic', target: 'color/border/subtle' },
  { name: 'divider/base/thickness', description: 'Divider thickness.', scopes: ['WIDTH_HEIGHT'], source: 'Semantic', target: 'border-width/component/divider' },
  { name: 'divider/base/gap', description: 'Gap between a divider rule and its inline label.', scopes: ['GAP'], source: 'Semantic', target: 'space/component/gap-md' },
  { name: 'divider/base/fg', description: 'Divider label.', scopes: ['TEXT_FILL'], source: 'Semantic', target: 'color/content/secondary' },
  { name: 'divider/base/font-size', description: 'Divider label size.', scopes: ['FONT_SIZE'], source: 'Semantic', target: 'font-size/body/sm' },

  // Progress
  { name: 'progress/base/track', description: 'Unfilled part of a progress bar.', scopes: ['FRAME_FILL', 'SHAPE_FILL'], source: 'Semantic', target: 'color/surface/sunken' },
  { name: 'progress/base/radius', description: 'A progress bar is fully rounded.', scopes: ['CORNER_RADIUS'], source: 'Semantic', target: 'radius/component/pill' },
  { name: 'progress/base/height', description: 'Progress bar thickness.', scopes: ['WIDTH_HEIGHT'], source: 'Semantic', target: 'space/component/padding-sm' },
  { name: 'progress/base/gap', description: 'Gap between a progress bar and its figure.', scopes: ['GAP'], source: 'Semantic', target: 'space/component/gap-sm' },
  { name: 'progress/base/font-size', description: 'Progress figure size.', scopes: ['FONT_SIZE'], source: 'Semantic', target: 'font-size/body/sm' },
  { name: 'progress/normal/bg', description: 'Filled part of a progress bar in flight.', scopes: ['FRAME_FILL', 'SHAPE_FILL'], source: 'Semantic', target: 'color/action/primary/bg' },
  { name: 'progress/normal/fg', description: 'Progress figure in flight.', scopes: ['TEXT_FILL'], source: 'Semantic', target: 'color/content/primary' },
  { name: 'progress/success/bg', description: 'Filled part of a completed progress bar.', scopes: ['FRAME_FILL', 'SHAPE_FILL'], source: 'Semantic', target: 'color/status/success/fg' },
  { name: 'progress/success/fg', description: 'Figure of a completed progress bar.', scopes: ['TEXT_FILL'], source: 'Semantic', target: 'color/status/success/fg' },
  { name: 'progress/exception/bg', description: 'Filled part of a failed progress bar.', scopes: ['FRAME_FILL', 'SHAPE_FILL'], source: 'Semantic', target: 'color/status/danger/fg' },
  { name: 'progress/exception/fg', description: 'Figure of a failed progress bar.', scopes: ['TEXT_FILL'], source: 'Semantic', target: 'color/status/danger/fg' },

  // InputNumber. The field itself reuses the input roles; only the stepper is new.
  { name: 'input-number/stepper/bg', description: 'Stepper column background.', scopes: ['FRAME_FILL', 'SHAPE_FILL'], source: 'Semantic', target: 'color/action/secondary/bg' },
  { name: 'input-number/stepper/fg', description: 'Stepper arrows.', scopes: ['TEXT_FILL'], source: 'Semantic', target: 'color/content/secondary' },
  { name: 'input-number/stepper/fg-disabled', description: 'Stepper arrows on a disabled field.', scopes: ['TEXT_FILL'], source: 'Semantic', target: 'color/content/disabled' },
  { name: 'input-number/stepper/border', description: 'Rule between the field and its stepper.', scopes: ['STROKE_COLOR'], source: 'Semantic', target: 'color/border/subtle' },
  { name: 'input-number/stepper/width', description: 'Stepper column width.', scopes: ['WIDTH_HEIGHT'], source: 'Semantic', target: 'size/icon/lg' },
  { name: 'input-number/stepper/icon-size', description: 'Stepper arrow box.', scopes: ['WIDTH_HEIGHT'], source: 'Semantic', target: 'size/icon/sm' },

  // Tabs. The set models one tab; a tab bar is assembled from instances of it.
  { name: 'tabs/base/bg', description: 'Tab background.', scopes: ['FRAME_FILL', 'SHAPE_FILL'], source: 'Semantic', target: 'color/surface/default' },
  { name: 'tabs/base/fg', description: 'Resting tab label.', scopes: ['TEXT_FILL'], source: 'Semantic', target: 'color/content/secondary' },
  { name: 'tabs/base/fg-selected', description: 'Selected tab label.', scopes: ['TEXT_FILL'], source: 'Semantic', target: 'color/action/primary/bg' },
  { name: 'tabs/base/fg-disabled', description: 'Disabled tab label.', scopes: ['TEXT_FILL'], source: 'Semantic', target: 'color/content/disabled' },
  { name: 'tabs/base/indicator', description: 'Rule under the selected tab.', scopes: ['FRAME_FILL', 'SHAPE_FILL'], source: 'Semantic', target: 'color/action/primary/bg' },
  { name: 'tabs/base/indicator-height', description: 'Thickness of that rule.', scopes: ['WIDTH_HEIGHT'], source: 'Semantic', target: 'border-width/component/emphasis' },
  { name: 'tabs/base/padding-x', description: 'Tab horizontal padding.', scopes: ['GAP'], source: 'Semantic', target: 'space/component/padding-md' },
  { name: 'tabs/base/padding-y', description: 'Tab vertical padding.', scopes: ['GAP'], source: 'Semantic', target: 'space/component/padding-sm' },
  { name: 'tabs/base/gap', description: 'Gap between a tab icon and its label.', scopes: ['GAP'], source: 'Semantic', target: 'space/component/gap-sm' },
  { name: 'tabs/base/font-size', description: 'Tab label size.', scopes: ['FONT_SIZE'], source: 'Semantic', target: 'font-size/body/md' },

  // Tooltip
  { name: 'tooltip/base/bg', description: 'Tooltip bubble.', scopes: ['FRAME_FILL', 'SHAPE_FILL'], source: 'Semantic', target: 'color/surface/overlay' },
  { name: 'tooltip/base/fg', description: 'Tooltip text.', scopes: ['TEXT_FILL'], source: 'Semantic', target: 'color/content/inverse' },
  { name: 'tooltip/base/radius', description: 'Tooltip corner radius.', scopes: ['CORNER_RADIUS'], source: 'Semantic', target: 'radius/component/sm' },
  { name: 'tooltip/base/padding-x', description: 'Tooltip horizontal padding.', scopes: ['GAP'], source: 'Semantic', target: 'space/component/padding-sm' },
  { name: 'tooltip/base/padding-y', description: 'Tooltip vertical padding.', scopes: ['GAP'], source: 'Semantic', target: 'space/component/padding-xs' },
  { name: 'tooltip/base/font-size', description: 'Tooltip text size.', scopes: ['FONT_SIZE'], source: 'Semantic', target: 'font-size/body/sm' },
  { name: 'tooltip/base/arrow-size', description: 'Tooltip arrow.', scopes: ['WIDTH_HEIGHT'], source: 'Semantic', target: 'space/component/padding-sm' },
  { name: 'tooltip/base/elevation', description: 'Tooltip elevation level.', scopes: ['EFFECT_FLOAT'], source: 'Semantic', target: 'elevation/surface/overlay' },

  // Spin
  { name: 'spin/base/fg', description: 'Spinner.', scopes: ['TEXT_FILL'], source: 'Semantic', target: 'color/action/primary/bg' },
  { name: 'spin/base/fg-tip', description: 'Text under a spinner.', scopes: ['TEXT_FILL'], source: 'Semantic', target: 'color/content/secondary' },
  { name: 'spin/base/gap', description: 'Gap between a spinner and its tip.', scopes: ['GAP'], source: 'Semantic', target: 'space/component/gap-sm' },
  { name: 'spin/base/font-size', description: 'Tip size.', scopes: ['FONT_SIZE'], source: 'Semantic', target: 'font-size/body/sm' },
  { name: 'spin/size-sm/size', description: 'Small spinner.', scopes: ['WIDTH_HEIGHT'], source: 'Semantic', target: 'size/icon/sm' },
  { name: 'spin/base/size', description: 'Default spinner.', scopes: ['WIDTH_HEIGHT'], source: 'Semantic', target: 'size/icon/md' },
  { name: 'spin/size-lg/size', description: 'Large spinner.', scopes: ['WIDTH_HEIGHT'], source: 'Semantic', target: 'size/icon/lg' },

  // Breadcrumb. One crumb; a trail is assembled from instances of it.
  { name: 'breadcrumb/base/fg', description: 'Crumb of an ancestor, which is still a link.', scopes: ['TEXT_FILL'], source: 'Semantic', target: 'color/content/secondary' },
  { name: 'breadcrumb/base/fg-current', description: 'Crumb of the page you are on.', scopes: ['TEXT_FILL'], source: 'Semantic', target: 'color/content/primary' },
  { name: 'breadcrumb/base/separator', description: 'Separator between crumbs.', scopes: ['TEXT_FILL'], source: 'Semantic', target: 'color/content/disabled' },
  { name: 'breadcrumb/base/gap', description: 'Gap around a separator.', scopes: ['GAP'], source: 'Semantic', target: 'space/component/gap-sm' },
  { name: 'breadcrumb/base/font-size', description: 'Crumb size.', scopes: ['FONT_SIZE'], source: 'Semantic', target: 'font-size/body/md' },
  { name: 'breadcrumb/base/icon-size', description: 'Separator box.', scopes: ['WIDTH_HEIGHT'], source: 'Semantic', target: 'size/icon/sm' },

  // Steps. The set models one step; a stepper is assembled from instances of it.
  { name: 'steps/wait/bg', description: 'Indicator of a step not yet reached.', scopes: ['FRAME_FILL', 'SHAPE_FILL'], source: 'Semantic', target: 'color/action/secondary/bg' },
  { name: 'steps/wait/fg', description: 'Number inside a step not yet reached.', scopes: ['TEXT_FILL'], source: 'Semantic', target: 'color/content/disabled' },
  { name: 'steps/process/bg', description: 'Indicator of the step in hand.', scopes: ['FRAME_FILL', 'SHAPE_FILL'], source: 'Semantic', target: 'color/action/primary/bg' },
  { name: 'steps/process/fg', description: 'Number inside the step in hand.', scopes: ['TEXT_FILL'], source: 'Semantic', target: 'color/action/primary/fg' },
  { name: 'steps/finish/bg', description: 'Indicator of a step already done.', scopes: ['FRAME_FILL', 'SHAPE_FILL'], source: 'Semantic', target: 'color/status/success/fg' },
  { name: 'steps/finish/fg', description: 'Tick inside a step already done.', scopes: ['TEXT_FILL'], source: 'Semantic', target: 'color/content/inverse' },
  { name: 'steps/error/bg', description: 'Indicator of a step that failed.', scopes: ['FRAME_FILL', 'SHAPE_FILL'], source: 'Semantic', target: 'color/status/danger/fg' },
  { name: 'steps/error/fg', description: 'Mark inside a step that failed.', scopes: ['TEXT_FILL'], source: 'Semantic', target: 'color/content/inverse' },
  { name: 'steps/base/connector', description: 'Line from one step to the next.', scopes: ['FRAME_FILL', 'SHAPE_FILL'], source: 'Semantic', target: 'color/border/subtle' },
  { name: 'steps/base/connector-done', description: 'That line once the step is behind you.', scopes: ['FRAME_FILL', 'SHAPE_FILL'], source: 'Semantic', target: 'color/status/success/fg' },
  { name: 'steps/base/connector-height', description: 'Connector thickness.', scopes: ['WIDTH_HEIGHT'], source: 'Semantic', target: 'border-width/component/default' },
  { name: 'steps/base/title', description: 'Step title.', scopes: ['TEXT_FILL'], source: 'Semantic', target: 'color/content/primary' },
  { name: 'steps/base/title-waiting', description: 'Title of a step not yet reached.', scopes: ['TEXT_FILL'], source: 'Semantic', target: 'color/content/disabled' },
  { name: 'steps/base/indicator-size', description: 'Step indicator.', scopes: ['WIDTH_HEIGHT'], source: 'Semantic', target: 'size/icon/lg' },
  { name: 'steps/base/radius', description: 'A step indicator is fully rounded.', scopes: ['CORNER_RADIUS'], source: 'Semantic', target: 'radius/component/pill' },
  { name: 'steps/base/gap', description: 'Gap between an indicator and its title.', scopes: ['GAP'], source: 'Semantic', target: 'space/component/gap-sm' },
  { name: 'steps/base/font-size', description: 'Step title size.', scopes: ['FONT_SIZE'], source: 'Semantic', target: 'font-size/body/md' },
  { name: 'steps/base/font-size-indicator', description: 'Step number size.', scopes: ['FONT_SIZE'], source: 'Semantic', target: 'font-size/body/sm' },

  // Timeline. A dot has no text on it, so it is a dot rather than a bg with a missing fg.
  { name: 'timeline/default/dot', description: 'Dot of an ordinary entry.', scopes: ['FRAME_FILL', 'SHAPE_FILL'], source: 'Semantic', target: 'color/action/primary/bg' },
  { name: 'timeline/success/dot', description: 'Dot of an entry that went well.', scopes: ['FRAME_FILL', 'SHAPE_FILL'], source: 'Semantic', target: 'color/status/success/fg' },
  { name: 'timeline/danger/dot', description: 'Dot of an entry that did not.', scopes: ['FRAME_FILL', 'SHAPE_FILL'], source: 'Semantic', target: 'color/status/danger/fg' },
  { name: 'timeline/neutral/dot', description: 'Dot of an entry still to come.', scopes: ['FRAME_FILL', 'SHAPE_FILL'], source: 'Semantic', target: 'color/border/strong' },
  { name: 'timeline/base/line', description: 'Line running between entries.', scopes: ['FRAME_FILL', 'SHAPE_FILL'], source: 'Semantic', target: 'color/border/subtle' },
  { name: 'timeline/base/line-width', description: 'Thickness of that line.', scopes: ['WIDTH_HEIGHT'], source: 'Semantic', target: 'border-width/component/default' },
  { name: 'timeline/base/dot-size', description: 'Timeline dot.', scopes: ['WIDTH_HEIGHT'], source: 'Semantic', target: 'space/component/gap-sm' },
  { name: 'timeline/base/radius', description: 'A timeline dot is fully rounded.', scopes: ['CORNER_RADIUS'], source: 'Semantic', target: 'radius/component/pill' },
  { name: 'timeline/base/fg', description: 'Entry text.', scopes: ['TEXT_FILL'], source: 'Semantic', target: 'color/content/primary' },
  { name: 'timeline/base/fg-meta', description: 'Entry timestamp.', scopes: ['TEXT_FILL'], source: 'Semantic', target: 'color/content/secondary' },
  { name: 'timeline/base/gap', description: 'Gap between the rail and the entry.', scopes: ['GAP'], source: 'Semantic', target: 'space/component/gap-md' },
  { name: 'timeline/base/font-size', description: 'Entry text size.', scopes: ['FONT_SIZE'], source: 'Semantic', target: 'font-size/body/md' },
  { name: 'timeline/base/font-size-meta', description: 'Timestamp size.', scopes: ['FONT_SIZE'], source: 'Semantic', target: 'font-size/body/sm' },

  // Collapse
  { name: 'collapse/header/bg', description: 'Panel header.', scopes: ['FRAME_FILL', 'SHAPE_FILL'], source: 'Semantic', target: 'color/surface/sunken' },
  { name: 'collapse/header/fg', description: 'Panel header text.', scopes: ['TEXT_FILL'], source: 'Semantic', target: 'color/content/primary' },
  { name: 'collapse/header/fg-disabled', description: 'Header text of a panel that will not open.', scopes: ['TEXT_FILL'], source: 'Semantic', target: 'color/content/disabled' },
  { name: 'collapse/body/bg', description: 'Panel body.', scopes: ['FRAME_FILL', 'SHAPE_FILL'], source: 'Semantic', target: 'color/surface/default' },
  { name: 'collapse/body/fg', description: 'Panel body text.', scopes: ['TEXT_FILL'], source: 'Semantic', target: 'color/content/secondary' },
  { name: 'collapse/base/border', description: 'Panel border.', scopes: ['STROKE_COLOR'], source: 'Semantic', target: 'color/border/subtle' },
  { name: 'collapse/base/border-width', description: 'Panel border thickness.', scopes: ['STROKE_FLOAT'], source: 'Semantic', target: 'border-width/component/default' },
  { name: 'collapse/base/radius', description: 'Panel corner radius.', scopes: ['CORNER_RADIUS'], source: 'Semantic', target: 'radius/component/md' },
  { name: 'collapse/base/padding-x', description: 'Panel horizontal padding.', scopes: ['GAP'], source: 'Semantic', target: 'space/component/padding-md' },
  { name: 'collapse/base/padding-y', description: 'Panel vertical padding.', scopes: ['GAP'], source: 'Semantic', target: 'space/component/padding-sm' },
  { name: 'collapse/base/gap', description: 'Gap between a chevron and its header text.', scopes: ['GAP'], source: 'Semantic', target: 'space/component/gap-sm' },
  { name: 'collapse/base/font-size', description: 'Header text size.', scopes: ['FONT_SIZE'], source: 'Semantic', target: 'font-size/body/md' },
  { name: 'collapse/base/icon-size', description: 'Chevron box.', scopes: ['WIDTH_HEIGHT'], source: 'Semantic', target: 'size/icon/sm' },

  // Slider
  { name: 'slider/base/rail', description: 'The whole length of the slider.', scopes: ['FRAME_FILL', 'SHAPE_FILL'], source: 'Semantic', target: 'color/surface/sunken' },
  { name: 'slider/base/track', description: 'The part of it already chosen.', scopes: ['FRAME_FILL', 'SHAPE_FILL'], source: 'Semantic', target: 'color/action/primary/bg' },
  { name: 'slider/base/track-disabled', description: 'That part on a slider nobody can move.', scopes: ['FRAME_FILL', 'SHAPE_FILL'], source: 'Semantic', target: 'color/action/primary/disabled' },
  { name: 'slider/base/handle', description: 'Slider handle.', scopes: ['FRAME_FILL', 'SHAPE_FILL'], source: 'Semantic', target: 'color/surface/default' },
  { name: 'slider/base/handle-border', description: 'Ring around the handle.', scopes: ['STROKE_COLOR'], source: 'Semantic', target: 'color/action/primary/bg' },
  { name: 'slider/base/handle-border-disabled', description: 'That ring on a disabled slider.', scopes: ['STROKE_COLOR'], source: 'Semantic', target: 'color/border/disabled' },
  { name: 'slider/base/handle-border-width', description: 'Ring thickness.', scopes: ['STROKE_FLOAT'], source: 'Semantic', target: 'border-width/component/emphasis' },
  { name: 'slider/base/handle-size', description: 'Handle diameter.', scopes: ['WIDTH_HEIGHT'], source: 'Semantic', target: 'size/icon/sm' },
  { name: 'slider/base/rail-height', description: 'Rail thickness.', scopes: ['WIDTH_HEIGHT'], source: 'Semantic', target: 'space/component/padding-xs' },
  { name: 'slider/base/radius', description: 'Rail, track and handle are fully rounded.', scopes: ['CORNER_RADIUS'], source: 'Semantic', target: 'radius/component/pill' },

  // Segmented. The set models one segment; a control is assembled from instances of it.
  { name: 'segmented/base/bg', description: 'Resting segment.', scopes: ['FRAME_FILL', 'SHAPE_FILL'], source: 'Semantic', target: 'color/surface/sunken' },
  { name: 'segmented/base/fg', description: 'Resting segment label.', scopes: ['TEXT_FILL'], source: 'Semantic', target: 'color/content/secondary' },
  { name: 'segmented/selected/bg', description: 'Chosen segment.', scopes: ['FRAME_FILL', 'SHAPE_FILL'], source: 'Semantic', target: 'color/surface/default' },
  { name: 'segmented/selected/fg', description: 'Chosen segment label.', scopes: ['TEXT_FILL'], source: 'Semantic', target: 'color/content/primary' },
  { name: 'segmented/base/fg-disabled', description: 'Label of a segment that cannot be chosen.', scopes: ['TEXT_FILL'], source: 'Semantic', target: 'color/content/disabled' },
  { name: 'segmented/base/radius', description: 'Segment corner radius.', scopes: ['CORNER_RADIUS'], source: 'Semantic', target: 'radius/component/sm' },
  { name: 'segmented/base/padding-x', description: 'Segment horizontal padding.', scopes: ['GAP'], source: 'Semantic', target: 'space/component/padding-md' },
  { name: 'segmented/base/padding-y', description: 'Segment vertical padding.', scopes: ['GAP'], source: 'Semantic', target: 'space/component/padding-xs' },
  { name: 'segmented/base/font-size', description: 'Segment label size.', scopes: ['FONT_SIZE'], source: 'Semantic', target: 'font-size/body/md' },

  // Empty
  { name: 'empty/base/fg', description: 'Empty-state illustration.', scopes: ['TEXT_FILL'], source: 'Semantic', target: 'color/content/disabled' },
  { name: 'empty/base/fg-description', description: 'Empty-state description.', scopes: ['TEXT_FILL'], source: 'Semantic', target: 'color/content/secondary' },
  { name: 'empty/base/icon-size', description: 'Empty-state illustration box.', scopes: ['WIDTH_HEIGHT'], source: 'Semantic', target: 'size/control/lg' },
  { name: 'empty/base/gap', description: 'Gap between the illustration and its description.', scopes: ['GAP'], source: 'Semantic', target: 'space/component/gap-md' },
  { name: 'empty/base/font-size', description: 'Empty-state description size.', scopes: ['FONT_SIZE'], source: 'Semantic', target: 'font-size/body/md' },

  // Result
  { name: 'result/success/fg', description: 'Icon of a result that went well.', scopes: ['TEXT_FILL'], source: 'Semantic', target: 'color/status/success/fg' },
  { name: 'result/info/fg', description: 'Icon of a result that is merely news.', scopes: ['TEXT_FILL'], source: 'Semantic', target: 'color/status/info/fg' },
  { name: 'result/warning/fg', description: 'Icon of a result worth pausing over.', scopes: ['TEXT_FILL'], source: 'Semantic', target: 'color/status/warning/fg' },
  { name: 'result/error/fg', description: 'Icon of a result that failed.', scopes: ['TEXT_FILL'], source: 'Semantic', target: 'color/status/danger/fg' },
  { name: 'result/base/title', description: 'Result title.', scopes: ['TEXT_FILL'], source: 'Semantic', target: 'color/content/primary' },
  { name: 'result/base/subtitle', description: 'Result subtitle.', scopes: ['TEXT_FILL'], source: 'Semantic', target: 'color/content/secondary' },
  { name: 'result/base/icon-size', description: 'Result icon box.', scopes: ['WIDTH_HEIGHT'], source: 'Semantic', target: 'size/control/lg' },
  { name: 'result/base/gap', description: 'Gap between a result icon, its title and its subtitle.', scopes: ['GAP'], source: 'Semantic', target: 'space/component/gap-md' },
  { name: 'result/base/font-size-title', description: 'Result title size.', scopes: ['FONT_SIZE'], source: 'Semantic', target: 'font-size/heading/sm' },
  { name: 'result/base/font-size-subtitle', description: 'Result subtitle size.', scopes: ['FONT_SIZE'], source: 'Semantic', target: 'font-size/body/md' },

  // Statistic
  { name: 'statistic/base/title', description: 'What the figure is of.', scopes: ['TEXT_FILL'], source: 'Semantic', target: 'color/content/secondary' },
  { name: 'statistic/base/value', description: 'The figure itself.', scopes: ['TEXT_FILL'], source: 'Semantic', target: 'color/content/primary' },
  { name: 'statistic/up/value', description: 'A figure that has risen.', scopes: ['TEXT_FILL'], source: 'Semantic', target: 'color/status/success/fg' },
  { name: 'statistic/down/value', description: 'A figure that has fallen.', scopes: ['TEXT_FILL'], source: 'Semantic', target: 'color/status/danger/fg' },
  { name: 'statistic/base/gap', description: 'Gap between a title and its figure.', scopes: ['GAP'], source: 'Semantic', target: 'space/component/gap-xs' },
  { name: 'statistic/base/font-size-title', description: 'Title size.', scopes: ['FONT_SIZE'], source: 'Semantic', target: 'font-size/body/sm' },
  { name: 'statistic/base/font-size-value', description: 'Figure size.', scopes: ['FONT_SIZE'], source: 'Semantic', target: 'font-size/heading/md' },
  { name: 'statistic/base/icon-size', description: 'Trend arrow box.', scopes: ['WIDTH_HEIGHT'], source: 'Semantic', target: 'size/icon/sm' },

  // Message. A toast that lands at the top of the window and leaves on its own.
  { name: 'message/base/bg', description: 'Toast surface.', scopes: ['FRAME_FILL', 'SHAPE_FILL'], source: 'Semantic', target: 'color/surface/raised' },
  { name: 'message/base/fg', description: 'Toast text.', scopes: ['TEXT_FILL'], source: 'Semantic', target: 'color/content/primary' },
  { name: 'message/success/fg', description: 'Icon of a success toast.', scopes: ['TEXT_FILL'], source: 'Semantic', target: 'color/status/success/fg' },
  { name: 'message/info/fg', description: 'Icon of an info toast.', scopes: ['TEXT_FILL'], source: 'Semantic', target: 'color/status/info/fg' },
  { name: 'message/warning/fg', description: 'Icon of a warning toast.', scopes: ['TEXT_FILL'], source: 'Semantic', target: 'color/status/warning/fg' },
  { name: 'message/error/fg', description: 'Icon of an error toast.', scopes: ['TEXT_FILL'], source: 'Semantic', target: 'color/status/danger/fg' },
  { name: 'message/base/radius', description: 'Toast corner radius.', scopes: ['CORNER_RADIUS'], source: 'Semantic', target: 'radius/component/md' },
  { name: 'message/base/padding-x', description: 'Toast horizontal padding.', scopes: ['GAP'], source: 'Semantic', target: 'space/component/padding-md' },
  { name: 'message/base/padding-y', description: 'Toast vertical padding.', scopes: ['GAP'], source: 'Semantic', target: 'space/component/padding-sm' },
  { name: 'message/base/gap', description: 'Gap between a toast icon and its text.', scopes: ['GAP'], source: 'Semantic', target: 'space/component/gap-sm' },
  { name: 'message/base/font-size', description: 'Toast text size.', scopes: ['FONT_SIZE'], source: 'Semantic', target: 'font-size/body/md' },
  { name: 'message/base/icon-size', description: 'Toast icon box.', scopes: ['WIDTH_HEIGHT'], source: 'Semantic', target: 'size/icon/md' },
  { name: 'message/base/elevation', description: 'Toast elevation level.', scopes: ['EFFECT_FLOAT'], source: 'Semantic', target: 'elevation/surface/overlay' },

  // Notification. A message with room for a title, a body and a way out.
  { name: 'notification/base/bg', description: 'Notification surface.', scopes: ['FRAME_FILL', 'SHAPE_FILL'], source: 'Semantic', target: 'color/surface/raised' },
  { name: 'notification/base/fg', description: 'Notification title.', scopes: ['TEXT_FILL'], source: 'Semantic', target: 'color/content/primary' },
  { name: 'notification/base/fg-body', description: 'Notification body.', scopes: ['TEXT_FILL'], source: 'Semantic', target: 'color/content/secondary' },
  { name: 'notification/base/fg-close', description: 'Notification close affordance.', scopes: ['TEXT_FILL'], source: 'Semantic', target: 'color/content/disabled' },
  { name: 'notification/base/radius', description: 'Notification corner radius.', scopes: ['CORNER_RADIUS'], source: 'Semantic', target: 'radius/component/lg' },
  { name: 'notification/base/padding', description: 'Notification padding.', scopes: ['GAP'], source: 'Semantic', target: 'space/component/padding-md' },
  { name: 'notification/base/gap', description: 'Gap between a notification icon and its text.', scopes: ['GAP'], source: 'Semantic', target: 'space/component/gap-md' },
  { name: 'notification/base/gap-text', description: 'Gap between a notification title and its body.', scopes: ['GAP'], source: 'Semantic', target: 'space/component/gap-xs' },
  { name: 'notification/base/font-size-title', description: 'Notification title size.', scopes: ['FONT_SIZE'], source: 'Semantic', target: 'font-size/body/lg' },
  { name: 'notification/base/font-size-body', description: 'Notification body size.', scopes: ['FONT_SIZE'], source: 'Semantic', target: 'font-size/body/md' },
  { name: 'notification/base/icon-size', description: 'Notification icon box.', scopes: ['WIDTH_HEIGHT'], source: 'Semantic', target: 'size/icon/lg' },
  { name: 'notification/base/elevation', description: 'Notification elevation level.', scopes: ['EFFECT_FLOAT'], source: 'Semantic', target: 'elevation/surface/overlay' },

  // Skeleton
  { name: 'skeleton/base/bg', description: 'A block standing in for content still loading.', scopes: ['FRAME_FILL', 'SHAPE_FILL'], source: 'Semantic', target: 'color/surface/sunken' },
  { name: 'skeleton/base/fg', description: 'The lighter sweep that runs across it.', scopes: ['TEXT_FILL'], source: 'Semantic', target: 'color/action/secondary/bg', standalone: 'The lighter sweep, which is an animation rather than a state.' },
  { name: 'skeleton/base/radius', description: 'Skeleton block corner radius.', scopes: ['CORNER_RADIUS'], source: 'Semantic', target: 'radius/component/sm' },
  { name: 'skeleton/base/radius-round', description: 'Skeleton avatar and button blocks are fully rounded.', scopes: ['CORNER_RADIUS'], source: 'Semantic', target: 'radius/component/pill' },
  { name: 'skeleton/base/line-height', description: 'A skeleton line of text.', scopes: ['WIDTH_HEIGHT'], source: 'Semantic', target: 'space/component/padding-md' },
  { name: 'skeleton/base/gap', description: 'Gap between skeleton lines.', scopes: ['GAP'], source: 'Semantic', target: 'space/component/gap-sm', standalone: 'Gap between skeleton blocks, applied when a loading layout is assembled.' },
  { name: 'skeleton/base/avatar-size', description: 'A skeleton avatar.', scopes: ['WIDTH_HEIGHT'], source: 'Semantic', target: 'size/control/md' },

  // Modal. The footer holds real Button instances, so no button token is restated here.
  { name: 'modal/base/bg', description: 'Modal surface.', scopes: ['FRAME_FILL', 'SHAPE_FILL'], source: 'Semantic', target: 'color/surface/raised' },
  { name: 'modal/base/fg', description: 'Modal title.', scopes: ['TEXT_FILL'], source: 'Semantic', target: 'color/content/primary' },
  { name: 'modal/base/fg-body', description: 'Modal body.', scopes: ['TEXT_FILL'], source: 'Semantic', target: 'color/content/secondary' },
  { name: 'modal/base/fg-close', description: 'Modal close affordance.', scopes: ['TEXT_FILL'], source: 'Semantic', target: 'color/content/disabled' },
  { name: 'modal/base/border', description: 'Rule between the modal and its footer.', scopes: ['STROKE_COLOR'], source: 'Semantic', target: 'color/border/subtle' },
  { name: 'modal/base/border-width', description: 'Thickness of that rule.', scopes: ['STROKE_FLOAT'], source: 'Semantic', target: 'border-width/component/divider' },
  { name: 'modal/base/radius', description: 'Modal corner radius.', scopes: ['CORNER_RADIUS'], source: 'Semantic', target: 'radius/component/lg' },
  { name: 'modal/base/padding', description: 'Modal padding.', scopes: ['GAP'], source: 'Semantic', target: 'space/component/padding-lg' },
  { name: 'modal/base/gap', description: 'Gap between a modal title, its body and its footer.', scopes: ['GAP'], source: 'Semantic', target: 'space/component/gap-md' },
  { name: 'modal/base/gap-actions', description: 'Gap between the footer buttons.', scopes: ['GAP'], source: 'Semantic', target: 'space/component/gap-sm' },
  { name: 'modal/base/font-size-title', description: 'Modal title size.', scopes: ['FONT_SIZE'], source: 'Semantic', target: 'font-size/heading/sm' },
  { name: 'modal/base/font-size-body', description: 'Modal body size.', scopes: ['FONT_SIZE'], source: 'Semantic', target: 'font-size/body/md' },
  { name: 'modal/base/icon-size', description: 'Modal close icon box.', scopes: ['WIDTH_HEIGHT'], source: 'Semantic', target: 'size/icon/md' },
  { name: 'modal/base/elevation', description: 'Modal elevation level.', scopes: ['EFFECT_FLOAT'], source: 'Semantic', target: 'elevation/surface/modal' },
  { name: 'modal/base/scrim', description: 'The page behind a modal, dimmed.', scopes: ['FRAME_FILL', 'SHAPE_FILL'], source: 'Semantic', target: 'color/surface/overlay', standalone: 'The page behind a modal, which is not part of the modal.' },

  // Select. The field is an Input wearing a chevron, so only the chevron is new.
  { name: 'select/base/fg-arrow', description: 'The chevron at the end of a select.', scopes: ['TEXT_FILL'], source: 'Semantic', target: 'color/content/secondary' },
  { name: 'select/base/fg-arrow-disabled', description: 'That chevron on a select nobody can open.', scopes: ['TEXT_FILL'], source: 'Semantic', target: 'color/content/disabled' },
  { name: 'select/base/icon-size', description: 'Chevron box.', scopes: ['WIDTH_HEIGHT'], source: 'Semantic', target: 'size/icon/sm' },

  // Pagination. The set models one item; a pager is assembled from instances of it.
  { name: 'pagination/base/bg', description: 'Resting pagination item.', scopes: ['FRAME_FILL', 'SHAPE_FILL'], source: 'Semantic', target: 'color/surface/default' },
  { name: 'pagination/base/fg', description: 'Resting pagination item label.', scopes: ['TEXT_FILL'], source: 'Semantic', target: 'color/content/primary' },
  { name: 'pagination/active/bg', description: 'The page you are on.', scopes: ['FRAME_FILL', 'SHAPE_FILL'], source: 'Semantic', target: 'color/action/primary/bg' },
  { name: 'pagination/active/fg', description: 'Label of the page you are on.', scopes: ['TEXT_FILL'], source: 'Semantic', target: 'color/action/primary/fg' },
  { name: 'pagination/base/fg-disabled', description: 'Label of an item that leads nowhere.', scopes: ['TEXT_FILL'], source: 'Semantic', target: 'color/content/disabled' },
  { name: 'pagination/base/border', description: 'Pagination item border.', scopes: ['STROKE_COLOR'], source: 'Semantic', target: 'color/border/default' },
  { name: 'pagination/base/border-width', description: 'That border thickness.', scopes: ['STROKE_FLOAT'], source: 'Semantic', target: 'border-width/component/default' },
  { name: 'pagination/base/radius', description: 'Pagination item corner radius.', scopes: ['CORNER_RADIUS'], source: 'Semantic', target: 'radius/component/sm' },
  { name: 'pagination/base/size', description: 'Pagination item, which is square.', scopes: ['WIDTH_HEIGHT'], source: 'Semantic', target: 'size/control/sm' },
  { name: 'pagination/base/font-size', description: 'Page number size.', scopes: ['FONT_SIZE'], source: 'Semantic', target: 'font-size/body/md' },
  { name: 'pagination/base/icon-size', description: 'Arrow and ellipsis box.', scopes: ['WIDTH_HEIGHT'], source: 'Semantic', target: 'size/icon/sm' },

  // Popconfirm. A tooltip with a question in it and two real Buttons underneath.
  { name: 'popconfirm/base/bg', description: 'Popconfirm bubble.', scopes: ['FRAME_FILL', 'SHAPE_FILL'], source: 'Semantic', target: 'color/surface/raised' },
  { name: 'popconfirm/base/fg', description: 'Popconfirm question.', scopes: ['TEXT_FILL'], source: 'Semantic', target: 'color/content/primary' },
  { name: 'popconfirm/base/fg-icon', description: 'The icon that marks it as a question worth answering.', scopes: ['TEXT_FILL'], source: 'Semantic', target: 'color/status/warning/fg' },
  { name: 'popconfirm/base/radius', description: 'Popconfirm corner radius.', scopes: ['CORNER_RADIUS'], source: 'Semantic', target: 'radius/component/md' },
  { name: 'popconfirm/base/padding', description: 'Popconfirm padding.', scopes: ['GAP'], source: 'Semantic', target: 'space/component/padding-md' },
  { name: 'popconfirm/base/gap', description: 'Gap between the icon, the question and the actions.', scopes: ['GAP'], source: 'Semantic', target: 'space/component/gap-sm' },
  { name: 'popconfirm/base/font-size', description: 'Question size.', scopes: ['FONT_SIZE'], source: 'Semantic', target: 'font-size/body/md' },
  { name: 'popconfirm/base/icon-size', description: 'Question icon box.', scopes: ['WIDTH_HEIGHT'], source: 'Semantic', target: 'size/icon/md' },
  { name: 'popconfirm/base/elevation', description: 'Popconfirm elevation level.', scopes: ['EFFECT_FLOAT'], source: 'Semantic', target: 'elevation/surface/overlay' },

  // Drawer. A modal that comes in from the edge, so it shares the modal shape and not its radius.
  { name: 'drawer/base/bg', description: 'Drawer surface.', scopes: ['FRAME_FILL', 'SHAPE_FILL'], source: 'Semantic', target: 'color/surface/raised' },
  { name: 'drawer/base/fg', description: 'Drawer title.', scopes: ['TEXT_FILL'], source: 'Semantic', target: 'color/content/primary' },
  { name: 'drawer/base/fg-body', description: 'Drawer body.', scopes: ['TEXT_FILL'], source: 'Semantic', target: 'color/content/secondary' },
  { name: 'drawer/base/fg-close', description: 'Drawer close affordance.', scopes: ['TEXT_FILL'], source: 'Semantic', target: 'color/content/disabled' },
  { name: 'drawer/base/border', description: 'Rule under the drawer header and above its footer.', scopes: ['STROKE_COLOR'], source: 'Semantic', target: 'color/border/subtle' },
  { name: 'drawer/base/border-width', description: 'Thickness of those rules.', scopes: ['STROKE_FLOAT'], source: 'Semantic', target: 'border-width/component/divider' },
  { name: 'drawer/base/padding', description: 'Drawer padding.', scopes: ['GAP'], source: 'Semantic', target: 'space/component/padding-lg' },
  { name: 'drawer/base/gap', description: 'Gap between drawer sections.', scopes: ['GAP'], source: 'Semantic', target: 'space/component/gap-md' },
  { name: 'drawer/base/font-size-title', description: 'Drawer title size.', scopes: ['FONT_SIZE'], source: 'Semantic', target: 'font-size/heading/sm' },
  { name: 'drawer/base/font-size-body', description: 'Drawer body size.', scopes: ['FONT_SIZE'], source: 'Semantic', target: 'font-size/body/md' },
  { name: 'drawer/base/icon-size', description: 'Drawer close icon box.', scopes: ['WIDTH_HEIGHT'], source: 'Semantic', target: 'size/icon/md' },
  { name: 'drawer/base/elevation', description: 'Drawer elevation level.', scopes: ['EFFECT_FLOAT'], source: 'Semantic', target: 'elevation/surface/modal' },

  // Form. The control is a real Input instance, so no input token is restated here.
  { name: 'form/base/label', description: 'Field label.', scopes: ['TEXT_FILL'], source: 'Semantic', target: 'color/content/primary' },
  { name: 'form/base/required', description: 'The mark that says a field cannot be left empty.', scopes: ['TEXT_FILL'], source: 'Semantic', target: 'color/status/danger/fg' },
  { name: 'form/base/help', description: 'Hint under a field.', scopes: ['TEXT_FILL'], source: 'Semantic', target: 'color/content/secondary' },
  { name: 'form/base/error', description: 'What is wrong with a field.', scopes: ['TEXT_FILL'], source: 'Semantic', target: 'color/status/danger/fg' },
  { name: 'form/base/gap', description: 'Gap between a label, its control and its hint.', scopes: ['GAP'], source: 'Semantic', target: 'space/component/gap-xs' },
  { name: 'form/base/gap-horizontal', description: 'Gap between a label and its control when they sit side by side.', scopes: ['GAP'], source: 'Semantic', target: 'space/component/gap-md' },
  { name: 'form/base/font-size-label', description: 'Label size.', scopes: ['FONT_SIZE'], source: 'Semantic', target: 'font-size/body/md' },
  { name: 'form/base/font-size-help', description: 'Hint size.', scopes: ['FONT_SIZE'], source: 'Semantic', target: 'font-size/body/sm' },

  // Table. The set models one cell; a table is assembled from instances of it.
  { name: 'table/header/bg', description: 'Header cell.', scopes: ['FRAME_FILL', 'SHAPE_FILL'], source: 'Semantic', target: 'color/surface/sunken' },
  { name: 'table/header/fg', description: 'Column name.', scopes: ['TEXT_FILL'], source: 'Semantic', target: 'color/content/primary' },
  { name: 'table/body/bg', description: 'Body cell.', scopes: ['FRAME_FILL', 'SHAPE_FILL'], source: 'Semantic', target: 'color/surface/default' },
  { name: 'table/body/fg', description: 'Cell value.', scopes: ['TEXT_FILL'], source: 'Semantic', target: 'color/content/primary' },
  { name: 'table/selected/bg', description: 'Cell of a row that has been picked.', scopes: ['FRAME_FILL', 'SHAPE_FILL'], source: 'Semantic', target: 'color/selection/bg' },
  { name: 'table/selected/fg', description: 'Value in a picked row.', scopes: ['TEXT_FILL'], source: 'Semantic', target: 'color/selection/fg' },
  { name: 'table/base/border', description: 'Rule between rows.', scopes: ['STROKE_COLOR'], source: 'Semantic', target: 'color/border/subtle' },
  { name: 'table/base/border-width', description: 'Thickness of that rule.', scopes: ['STROKE_FLOAT'], source: 'Semantic', target: 'border-width/component/divider' },
  { name: 'table/base/padding-x', description: 'Cell horizontal padding.', scopes: ['GAP'], source: 'Semantic', target: 'space/component/padding-md' },
  { name: 'table/base/padding-y', description: 'Cell vertical padding.', scopes: ['GAP'], source: 'Semantic', target: 'space/component/padding-sm' },
  { name: 'table/base/gap', description: 'Gap between a column name and its sort control.', scopes: ['GAP'], source: 'Semantic', target: 'space/component/gap-xs' },
  { name: 'table/base/font-size', description: 'Cell text size.', scopes: ['FONT_SIZE'], source: 'Semantic', target: 'font-size/body/md' },
  { name: 'table/base/icon-size', description: 'Sort control box.', scopes: ['WIDTH_HEIGHT'], source: 'Semantic', target: 'size/icon/sm' },

  // Menu. The set models one item; a menu is assembled from instances of it.
  { name: 'menu/base/bg', description: 'Resting menu item.', scopes: ['FRAME_FILL', 'SHAPE_FILL'], source: 'Semantic', target: 'color/surface/default' },
  { name: 'menu/base/fg', description: 'Resting menu item label.', scopes: ['TEXT_FILL'], source: 'Semantic', target: 'color/content/primary' },
  { name: 'menu/selected/bg', description: 'The item you are on.', scopes: ['FRAME_FILL', 'SHAPE_FILL'], source: 'Semantic', target: 'color/selection/bg' },
  { name: 'menu/selected/fg', description: 'Label of the item you are on.', scopes: ['TEXT_FILL'], source: 'Semantic', target: 'color/selection/fg' },
  { name: 'menu/base/fg-disabled', description: 'Label of an item that leads nowhere.', scopes: ['TEXT_FILL'], source: 'Semantic', target: 'color/content/disabled' },
  { name: 'menu/base/indicator', description: 'The bar marking the item you are on.', scopes: ['FRAME_FILL', 'SHAPE_FILL'], source: 'Semantic', target: 'color/action/primary/bg' },
  { name: 'menu/base/indicator-width', description: 'Thickness of that bar.', scopes: ['WIDTH_HEIGHT'], source: 'Semantic', target: 'border-width/component/emphasis' },
  { name: 'menu/base/radius', description: 'Menu item corner radius.', scopes: ['CORNER_RADIUS'], source: 'Semantic', target: 'radius/component/sm' },
  { name: 'menu/base/padding-x', description: 'Menu item horizontal padding.', scopes: ['GAP'], source: 'Semantic', target: 'space/component/padding-md' },
  { name: 'menu/base/padding-y', description: 'Menu item vertical padding.', scopes: ['GAP'], source: 'Semantic', target: 'space/component/padding-sm' },
  { name: 'menu/base/gap', description: 'Gap between a menu icon, its label and its chevron.', scopes: ['GAP'], source: 'Semantic', target: 'space/component/gap-sm' },
  { name: 'menu/base/font-size', description: 'Menu item label size.', scopes: ['FONT_SIZE'], source: 'Semantic', target: 'font-size/body/md' },
  { name: 'menu/base/icon-size', description: 'Menu icon box.', scopes: ['WIDTH_HEIGHT'], source: 'Semantic', target: 'size/icon/md' },

  // Dropdown. The set models one item; the panel a select or a dropdown opens is assembled from
  // instances of it.
  { name: 'dropdown/base/bg', description: 'Resting dropdown item.', scopes: ['FRAME_FILL', 'SHAPE_FILL'], source: 'Semantic', target: 'color/surface/raised' },
  { name: 'dropdown/base/fg', description: 'Resting dropdown item label.', scopes: ['TEXT_FILL'], source: 'Semantic', target: 'color/content/primary' },
  { name: 'dropdown/selected/bg', description: 'The item already chosen.', scopes: ['FRAME_FILL', 'SHAPE_FILL'], source: 'Semantic', target: 'color/selection/bg' },
  { name: 'dropdown/selected/fg', description: 'Label of the item already chosen.', scopes: ['TEXT_FILL'], source: 'Semantic', target: 'color/selection/fg' },
  { name: 'dropdown/danger/bg', description: 'An item that destroys something.', scopes: ['FRAME_FILL', 'SHAPE_FILL'], source: 'Semantic', target: 'color/surface/raised' },
  { name: 'dropdown/danger/fg', description: 'Label of an item that destroys something.', scopes: ['TEXT_FILL'], source: 'Semantic', target: 'color/status/danger/fg' },
  { name: 'dropdown/base/fg-disabled', description: 'Label of an item that cannot be picked.', scopes: ['TEXT_FILL'], source: 'Semantic', target: 'color/content/disabled' },
  { name: 'dropdown/base/radius', description: 'Dropdown item corner radius.', scopes: ['CORNER_RADIUS'], source: 'Semantic', target: 'radius/component/sm' },
  { name: 'dropdown/base/padding-x', description: 'Dropdown item horizontal padding.', scopes: ['GAP'], source: 'Semantic', target: 'space/component/padding-md' },
  { name: 'dropdown/base/padding-y', description: 'Dropdown item vertical padding.', scopes: ['GAP'], source: 'Semantic', target: 'space/component/padding-sm' },
  { name: 'dropdown/base/gap', description: 'Gap between a dropdown icon and its label.', scopes: ['GAP'], source: 'Semantic', target: 'space/component/gap-sm' },
  { name: 'dropdown/base/font-size', description: 'Dropdown item label size.', scopes: ['FONT_SIZE'], source: 'Semantic', target: 'font-size/body/md' },
  { name: 'dropdown/base/icon-size', description: 'Dropdown icon box.', scopes: ['WIDTH_HEIGHT'], source: 'Semantic', target: 'size/icon/sm' },

  // DatePicker and TimePicker. Both are an Input wearing an icon, so only the icon is theirs.
  { name: 'date-picker/base/fg-icon', description: 'The calendar at the end of a date field.', scopes: ['TEXT_FILL'], source: 'Semantic', target: 'color/content/secondary' },
  { name: 'date-picker/base/fg-icon-disabled', description: 'That calendar on a field nobody can open.', scopes: ['TEXT_FILL'], source: 'Semantic', target: 'color/content/disabled' },
  { name: 'date-picker/base/icon-size', description: 'Calendar box.', scopes: ['WIDTH_HEIGHT'], source: 'Semantic', target: 'size/icon/sm' },
  { name: 'time-picker/base/fg-icon', description: 'The clock at the end of a time field.', scopes: ['TEXT_FILL'], source: 'Semantic', target: 'color/content/secondary' },
  { name: 'time-picker/base/fg-icon-disabled', description: 'That clock on a field nobody can open.', scopes: ['TEXT_FILL'], source: 'Semantic', target: 'color/content/disabled' },
  { name: 'time-picker/base/icon-size', description: 'Clock box.', scopes: ['WIDTH_HEIGHT'], source: 'Semantic', target: 'size/icon/sm' },

  // Upload. The trigger is a real Button instance, so no button token is restated here.
  { name: 'upload/base/bg', description: 'Drag-and-drop area.', scopes: ['FRAME_FILL', 'SHAPE_FILL'], source: 'Semantic', target: 'color/surface/sunken' },
  { name: 'upload/base/fg', description: 'What the drop area says.', scopes: ['TEXT_FILL'], source: 'Semantic', target: 'color/content/secondary' },
  { name: 'upload/base/fg-file', description: 'The name of a file already picked.', scopes: ['TEXT_FILL'], source: 'Semantic', target: 'color/content/primary' },
  { name: 'upload/base/fg-error', description: 'The name of a file that would not go.', scopes: ['TEXT_FILL'], source: 'Semantic', target: 'color/status/danger/fg' },
  { name: 'upload/base/border', description: 'The dashed edge of a drop area.', scopes: ['STROKE_COLOR'], source: 'Semantic', target: 'color/border/default' },
  { name: 'upload/base/border-width', description: 'Thickness of that edge.', scopes: ['STROKE_FLOAT'], source: 'Semantic', target: 'border-width/component/default' },
  { name: 'upload/base/radius', description: 'Drop area corner radius.', scopes: ['CORNER_RADIUS'], source: 'Semantic', target: 'radius/component/md' },
  { name: 'upload/base/padding', description: 'Drop area padding.', scopes: ['GAP'], source: 'Semantic', target: 'space/component/padding-lg' },
  { name: 'upload/base/gap', description: 'Gap between an upload icon and its text.', scopes: ['GAP'], source: 'Semantic', target: 'space/component/gap-sm' },
  { name: 'upload/base/font-size', description: 'Upload text size.', scopes: ['FONT_SIZE'], source: 'Semantic', target: 'font-size/body/md' },
  { name: 'upload/base/icon-size', description: 'Upload icon box.', scopes: ['WIDTH_HEIGHT'], source: 'Semantic', target: 'size/icon/md' },

  // List. The set models one row; a list is assembled from instances of it.
  { name: 'list/base/bg', description: 'List row.', scopes: ['FRAME_FILL', 'SHAPE_FILL'], source: 'Semantic', target: 'color/surface/default' },
  { name: 'list/base/fg', description: 'Row title.', scopes: ['TEXT_FILL'], source: 'Semantic', target: 'color/content/primary' },
  { name: 'list/base/fg-description', description: 'Row description.', scopes: ['TEXT_FILL'], source: 'Semantic', target: 'color/content/secondary' },
  { name: 'list/base/fg-action', description: 'Row action.', scopes: ['TEXT_FILL'], source: 'Semantic', target: 'color/content/secondary' },
  { name: 'list/base/border', description: 'Rule between rows.', scopes: ['STROKE_COLOR'], source: 'Semantic', target: 'color/border/subtle' },
  { name: 'list/base/border-width', description: 'Thickness of that rule.', scopes: ['STROKE_FLOAT'], source: 'Semantic', target: 'border-width/component/divider' },
  { name: 'list/base/padding-x', description: 'Row horizontal padding.', scopes: ['GAP'], source: 'Semantic', target: 'space/component/padding-md' },
  { name: 'list/base/padding-y', description: 'Row vertical padding.', scopes: ['GAP'], source: 'Semantic', target: 'space/component/padding-sm' },
  { name: 'list/base/gap', description: 'Gap between a row avatar, its text and its action.', scopes: ['GAP'], source: 'Semantic', target: 'space/component/gap-md' },
  { name: 'list/base/gap-text', description: 'Gap between a row title and its description.', scopes: ['GAP'], source: 'Semantic', target: 'space/component/gap-xs' },
  { name: 'list/base/font-size', description: 'Row title size.', scopes: ['FONT_SIZE'], source: 'Semantic', target: 'font-size/body/md' },
  { name: 'list/base/font-size-description', description: 'Row description size.', scopes: ['FONT_SIZE'], source: 'Semantic', target: 'font-size/body/sm' },
  { name: 'list/base/icon-size', description: 'Row action box.', scopes: ['WIDTH_HEIGHT'], source: 'Semantic', target: 'size/icon/sm' },

  // Descriptions. The set models one label-and-value pair.
  { name: 'descriptions/base/bg', description: 'A pair, which is unfilled unless it is bordered.', scopes: ['FRAME_FILL', 'SHAPE_FILL'], source: 'Semantic', target: 'color/surface/default' },
  { name: 'descriptions/base/fg', description: 'The value.', scopes: ['TEXT_FILL'], source: 'Semantic', target: 'color/content/primary' },
  { name: 'descriptions/base/fg-label', description: 'What the value is of.', scopes: ['TEXT_FILL'], source: 'Semantic', target: 'color/content/secondary' },
  { name: 'descriptions/base/bg-label', description: 'The label cell of a bordered pair.', scopes: ['FRAME_FILL', 'SHAPE_FILL'], source: 'Semantic', target: 'color/surface/sunken' },
  { name: 'descriptions/base/border', description: 'Rule around a bordered pair.', scopes: ['STROKE_COLOR'], source: 'Semantic', target: 'color/border/subtle' },
  { name: 'descriptions/base/border-width', description: 'Thickness of that rule.', scopes: ['STROKE_FLOAT'], source: 'Semantic', target: 'border-width/component/divider' },
  { name: 'descriptions/base/padding-x', description: 'Pair horizontal padding.', scopes: ['GAP'], source: 'Semantic', target: 'space/component/padding-md' },
  { name: 'descriptions/base/padding-y', description: 'Pair vertical padding.', scopes: ['GAP'], source: 'Semantic', target: 'space/component/padding-sm' },
  { name: 'descriptions/base/gap', description: 'Gap between a label and its value.', scopes: ['GAP'], source: 'Semantic', target: 'space/component/gap-xs' },
  { name: 'descriptions/base/font-size', description: 'Pair text size.', scopes: ['FONT_SIZE'], source: 'Semantic', target: 'font-size/body/md' },

  // Popover. A tooltip with room for a title and a body, so it sits on a raised surface rather
  // than the inverted one a tooltip uses.
  { name: 'popover/base/bg', description: 'Popover bubble.', scopes: ['FRAME_FILL', 'SHAPE_FILL'], source: 'Semantic', target: 'color/surface/raised' },
  { name: 'popover/base/fg', description: 'Popover title.', scopes: ['TEXT_FILL'], source: 'Semantic', target: 'color/content/primary' },
  { name: 'popover/base/fg-body', description: 'Popover body.', scopes: ['TEXT_FILL'], source: 'Semantic', target: 'color/content/secondary' },
  { name: 'popover/base/border', description: 'Rule under a popover title.', scopes: ['STROKE_COLOR'], source: 'Semantic', target: 'color/border/subtle', standalone: 'The rule under a popover title, drawn when the body is long enough to want one.' },
  { name: 'popover/base/border-width', description: 'Thickness of that rule.', scopes: ['STROKE_FLOAT'], source: 'Semantic', target: 'border-width/component/divider', standalone: 'Thickness of that same rule.' },
  { name: 'popover/base/radius', description: 'Popover corner radius.', scopes: ['CORNER_RADIUS'], source: 'Semantic', target: 'radius/component/md' },
  { name: 'popover/base/padding', description: 'Popover padding.', scopes: ['GAP'], source: 'Semantic', target: 'space/component/padding-md' },
  { name: 'popover/base/gap', description: 'Gap between a popover title and its body.', scopes: ['GAP'], source: 'Semantic', target: 'space/component/gap-sm' },
  { name: 'popover/base/arrow-size', description: 'Popover arrow.', scopes: ['WIDTH_HEIGHT'], source: 'Semantic', target: 'space/component/padding-sm' },
  { name: 'popover/base/font-size-title', description: 'Popover title size.', scopes: ['FONT_SIZE'], source: 'Semantic', target: 'font-size/body/md' },
  { name: 'popover/base/font-size-body', description: 'Popover body size.', scopes: ['FONT_SIZE'], source: 'Semantic', target: 'font-size/body/sm' },
  { name: 'popover/base/elevation', description: 'Popover elevation level.', scopes: ['EFFECT_FLOAT'], source: 'Semantic', target: 'elevation/surface/overlay' },

  // Rate
  { name: 'rate/base/fg', description: 'A star already given.', scopes: ['TEXT_FILL'], source: 'Semantic', target: 'color/status/warning/fg' },
  { name: 'rate/base/fg-empty', description: 'A star not yet given.', scopes: ['TEXT_FILL'], source: 'Semantic', target: 'color/border/strong' },
  { name: 'rate/base/fg-disabled', description: 'A star nobody can give.', scopes: ['TEXT_FILL'], source: 'Semantic', target: 'color/content/disabled' },
  { name: 'rate/base/gap', description: 'Gap between stars.', scopes: ['GAP'], source: 'Semantic', target: 'space/component/gap-xs', standalone: 'Gap between stars, applied when a rating is assembled from them.' },
  { name: 'rate/base/icon-size', description: 'Star box.', scopes: ['WIDTH_HEIGHT'], source: 'Semantic', target: 'size/icon/md' },

  // Cascader and TreeSelect. Both are a Select by another name, so only the chevron is theirs.
  { name: 'cascader/base/fg-icon', description: 'The chevron at the end of a cascader.', scopes: ['TEXT_FILL'], source: 'Semantic', target: 'color/content/secondary' },
  { name: 'cascader/base/fg-icon-disabled', description: 'That chevron on a cascader nobody can open.', scopes: ['TEXT_FILL'], source: 'Semantic', target: 'color/content/disabled' },
  { name: 'cascader/base/icon-size', description: 'Chevron box.', scopes: ['WIDTH_HEIGHT'], source: 'Semantic', target: 'size/icon/sm' },
  { name: 'tree-select/base/fg-icon', description: 'The chevron at the end of a tree select.', scopes: ['TEXT_FILL'], source: 'Semantic', target: 'color/content/secondary' },
  { name: 'tree-select/base/fg-icon-disabled', description: 'That chevron on a tree select nobody can open.', scopes: ['TEXT_FILL'], source: 'Semantic', target: 'color/content/disabled' },
  { name: 'tree-select/base/icon-size', description: 'Chevron box.', scopes: ['WIDTH_HEIGHT'], source: 'Semantic', target: 'size/icon/sm' },

  // Tree. The set models one node; a tree is assembled from instances of it, indented.
  { name: 'tree/base/bg', description: 'Resting tree node.', scopes: ['FRAME_FILL', 'SHAPE_FILL'], source: 'Semantic', target: 'color/surface/default' },
  { name: 'tree/base/fg', description: 'Node label.', scopes: ['TEXT_FILL'], source: 'Semantic', target: 'color/content/primary' },
  { name: 'tree/selected/bg', description: 'The node you are on.', scopes: ['FRAME_FILL', 'SHAPE_FILL'], source: 'Semantic', target: 'color/selection/bg' },
  { name: 'tree/selected/fg', description: 'Label of the node you are on.', scopes: ['TEXT_FILL'], source: 'Semantic', target: 'color/selection/fg' },
  { name: 'tree/base/fg-disabled', description: 'Label of a node that cannot be picked.', scopes: ['TEXT_FILL'], source: 'Semantic', target: 'color/content/disabled' },
  { name: 'tree/base/radius', description: 'Node corner radius.', scopes: ['CORNER_RADIUS'], source: 'Semantic', target: 'radius/component/sm' },
  { name: 'tree/base/padding-x', description: 'Node horizontal padding.', scopes: ['GAP'], source: 'Semantic', target: 'space/component/padding-sm' },
  { name: 'tree/base/padding-y', description: 'Node vertical padding.', scopes: ['GAP'], source: 'Semantic', target: 'space/component/padding-xs' },
  { name: 'tree/base/gap', description: 'Gap between a chevron, a checkbox and a label.', scopes: ['GAP'], source: 'Semantic', target: 'space/component/gap-sm' },
  { name: 'tree/base/indent', description: 'How far a child sits in from its parent.', scopes: ['GAP'], source: 'Semantic', target: 'space/component/padding-lg', standalone: 'How far a child sits in from its parent, applied when a tree is assembled.' },
  { name: 'tree/base/font-size', description: 'Node label size.', scopes: ['FONT_SIZE'], source: 'Semantic', target: 'font-size/body/md' },
  { name: 'tree/base/icon-size', description: 'Chevron box.', scopes: ['WIDTH_HEIGHT'], source: 'Semantic', target: 'size/icon/sm' },

  // Anchor. The set models one link; a rail is assembled from instances of it.
  { name: 'anchor/base/fg', description: 'A section you are not in.', scopes: ['TEXT_FILL'], source: 'Semantic', target: 'color/content/secondary' },
  { name: 'anchor/active/fg', description: 'The section you are in.', scopes: ['TEXT_FILL'], source: 'Semantic', target: 'color/action/primary/bg' },
  { name: 'anchor/base/rail', description: 'The line the links hang off.', scopes: ['FRAME_FILL', 'SHAPE_FILL'], source: 'Semantic', target: 'color/border/subtle' },
  { name: 'anchor/active/rail', description: 'That line beside the section you are in.', scopes: ['FRAME_FILL', 'SHAPE_FILL'], source: 'Semantic', target: 'color/action/primary/bg' },
  { name: 'anchor/base/rail-width', description: 'Rail thickness.', scopes: ['WIDTH_HEIGHT'], source: 'Semantic', target: 'border-width/component/emphasis' },
  { name: 'anchor/base/padding-x', description: 'Link horizontal padding.', scopes: ['GAP'], source: 'Semantic', target: 'space/component/padding-md' },
  { name: 'anchor/base/padding-y', description: 'Link vertical padding.', scopes: ['GAP'], source: 'Semantic', target: 'space/component/padding-xs' },
  { name: 'anchor/base/font-size', description: 'Link size.', scopes: ['FONT_SIZE'], source: 'Semantic', target: 'font-size/body/md' },

  // Typography. The text styles carry size and leading; these carry what the text means.
  { name: 'typography/base/fg', description: 'Ordinary running text.', scopes: ['TEXT_FILL'], source: 'Semantic', target: 'color/content/primary' },
  { name: 'typography/secondary/fg', description: 'Text that matters less than what is around it.', scopes: ['TEXT_FILL'], source: 'Semantic', target: 'color/content/secondary' },
  { name: 'typography/success/fg', description: 'Text that reports something went well.', scopes: ['TEXT_FILL'], source: 'Semantic', target: 'color/status/success/fg' },
  { name: 'typography/warning/fg', description: 'Text worth pausing over.', scopes: ['TEXT_FILL'], source: 'Semantic', target: 'color/status/warning/fg' },
  { name: 'typography/danger/fg', description: 'Text that reports something went wrong.', scopes: ['TEXT_FILL'], source: 'Semantic', target: 'color/status/danger/fg' },
  { name: 'typography/disabled/fg', description: 'Text that is there but not in play.', scopes: ['TEXT_FILL'], source: 'Semantic', target: 'color/content/disabled' },
  { name: 'typography/link/fg', description: 'Text you can follow.', scopes: ['TEXT_FILL'], source: 'Semantic', target: 'color/content/link' },
  { name: 'typography/base/font-size', description: 'Running text size.', scopes: ['FONT_SIZE'], source: 'Semantic', target: 'font-size/body/md' },

  // FloatButton. A button that floats over the page rather than sitting in it.
  { name: 'float-button/base/bg', description: 'Resting float button.', scopes: ['FRAME_FILL', 'SHAPE_FILL'], source: 'Semantic', target: 'color/surface/raised' },
  { name: 'float-button/base/fg', description: 'Resting float button icon.', scopes: ['TEXT_FILL'], source: 'Semantic', target: 'color/content/primary' },
  { name: 'float-button/primary/bg', description: 'A float button that is the main thing to do.', scopes: ['FRAME_FILL', 'SHAPE_FILL'], source: 'Semantic', target: 'color/action/primary/bg' },
  { name: 'float-button/primary/fg', description: 'Its icon.', scopes: ['TEXT_FILL'], source: 'Semantic', target: 'color/action/primary/fg' },
  { name: 'float-button/base/radius', description: 'A round float button.', scopes: ['CORNER_RADIUS'], source: 'Semantic', target: 'radius/component/pill' },
  { name: 'float-button/base/radius-square', description: 'A square one.', scopes: ['CORNER_RADIUS'], source: 'Semantic', target: 'radius/component/md' },
  { name: 'float-button/base/size', description: 'Float button diameter.', scopes: ['WIDTH_HEIGHT'], source: 'Semantic', target: 'size/control/lg' },
  { name: 'float-button/base/icon-size', description: 'Float button icon box.', scopes: ['WIDTH_HEIGHT'], source: 'Semantic', target: 'size/icon/md' },
  { name: 'float-button/base/elevation', description: 'Float button elevation level.', scopes: ['EFFECT_FLOAT'], source: 'Semantic', target: 'elevation/surface/overlay' },

  // Calendar. The set models one day; a month is assembled from instances of it.
  { name: 'calendar/base/bg', description: 'A day you have not picked.', scopes: ['FRAME_FILL', 'SHAPE_FILL'], source: 'Semantic', target: 'color/surface/default' },
  { name: 'calendar/base/fg', description: 'The date of such a day.', scopes: ['TEXT_FILL'], source: 'Semantic', target: 'color/content/primary' },
  { name: 'calendar/selected/bg', description: 'The day you picked.', scopes: ['FRAME_FILL', 'SHAPE_FILL'], source: 'Semantic', target: 'color/action/primary/bg' },
  { name: 'calendar/selected/fg', description: 'Its date.', scopes: ['TEXT_FILL'], source: 'Semantic', target: 'color/action/primary/fg' },
  { name: 'calendar/base/fg-outside', description: 'A day belonging to the month either side.', scopes: ['TEXT_FILL'], source: 'Semantic', target: 'color/content/disabled' },
  { name: 'calendar/base/border-today', description: 'The ring that marks today.', scopes: ['STROKE_COLOR'], source: 'Semantic', target: 'color/action/primary/bg' },
  { name: 'calendar/base/border-width', description: 'Thickness of that ring.', scopes: ['STROKE_FLOAT'], source: 'Semantic', target: 'border-width/component/default' },
  { name: 'calendar/base/radius', description: 'Day corner radius.', scopes: ['CORNER_RADIUS'], source: 'Semantic', target: 'radius/component/sm' },
  { name: 'calendar/base/size', description: 'A day, which is square.', scopes: ['WIDTH_HEIGHT'], source: 'Semantic', target: 'size/control/sm' },
  { name: 'calendar/base/font-size', description: 'Date size.', scopes: ['FONT_SIZE'], source: 'Semantic', target: 'font-size/body/sm' },

  // Carousel. The set models one dot; the run of them says how many slides there are.
  { name: 'carousel/base/dot', description: 'A slide you are not on.', scopes: ['FRAME_FILL', 'SHAPE_FILL'], source: 'Semantic', target: 'color/border/strong' },
  { name: 'carousel/active/dot', description: 'The slide you are on.', scopes: ['FRAME_FILL', 'SHAPE_FILL'], source: 'Semantic', target: 'color/action/primary/bg' },
  { name: 'carousel/base/dot-height', description: 'Dot thickness.', scopes: ['WIDTH_HEIGHT'], source: 'Semantic', target: 'space/component/padding-xs' },
  { name: 'carousel/base/radius', description: 'A dot is fully rounded.', scopes: ['CORNER_RADIUS'], source: 'Semantic', target: 'radius/component/pill' },
  { name: 'carousel/base/gap', description: 'Gap between dots.', scopes: ['GAP'], source: 'Semantic', target: 'space/component/gap-xs', standalone: 'Gap between dots, applied when the run of them is assembled.' },

  // Image
  { name: 'image/base/bg', description: 'The box an image will fill.', scopes: ['FRAME_FILL', 'SHAPE_FILL'], source: 'Semantic', target: 'color/surface/sunken' },
  { name: 'image/base/fg', description: 'What stands in for it meanwhile.', scopes: ['TEXT_FILL'], source: 'Semantic', target: 'color/content/disabled' },
  { name: 'image/base/fg-error', description: 'What stands in for an image that will not come.', scopes: ['TEXT_FILL'], source: 'Semantic', target: 'color/status/danger/fg' },
  { name: 'image/base/radius', description: 'Image corner radius.', scopes: ['CORNER_RADIUS'], source: 'Semantic', target: 'radius/component/md' },
  { name: 'image/base/icon-size', description: 'Stand-in icon box.', scopes: ['WIDTH_HEIGHT'], source: 'Semantic', target: 'size/control/lg' },

  // QRCode
  { name: 'qrcode/base/bg', description: 'The square a code is drawn in.', scopes: ['FRAME_FILL', 'SHAPE_FILL'], source: 'Semantic', target: 'color/surface/default' },
  { name: 'qrcode/base/fg', description: 'The code itself.', scopes: ['TEXT_FILL'], source: 'Semantic', target: 'color/content/primary' },
  { name: 'qrcode/base/bg-mask', description: 'What covers a code that has gone stale.', scopes: ['FRAME_FILL', 'SHAPE_FILL'], source: 'Semantic', target: 'color/surface/overlay' },
  { name: 'qrcode/base/fg-mask', description: 'What that cover says.', scopes: ['TEXT_FILL'], source: 'Semantic', target: 'color/content/inverse' },
  { name: 'qrcode/base/border', description: 'Rule around the code.', scopes: ['STROKE_COLOR'], source: 'Semantic', target: 'color/border/subtle' },
  { name: 'qrcode/base/border-width', description: 'Thickness of that rule.', scopes: ['STROKE_FLOAT'], source: 'Semantic', target: 'border-width/component/default' },
  { name: 'qrcode/base/radius', description: 'Code corner radius.', scopes: ['CORNER_RADIUS'], source: 'Semantic', target: 'radius/component/md' },
  { name: 'qrcode/base/padding', description: 'Quiet zone around the code.', scopes: ['GAP'], source: 'Semantic', target: 'space/component/padding-sm' },
  { name: 'qrcode/base/gap', description: 'Gap between the cover text and its action.', scopes: ['GAP'], source: 'Semantic', target: 'space/component/gap-sm' },
  { name: 'qrcode/base/font-size', description: 'Cover text size.', scopes: ['FONT_SIZE'], source: 'Semantic', target: 'font-size/body/sm' },
  { name: 'qrcode/base/icon-size', description: 'Cover action box.', scopes: ['WIDTH_HEIGHT'], source: 'Semantic', target: 'size/icon/md' },

  // PageHeader. The actions are real Button instances.
  { name: 'page-header/base/bg', description: 'Page header surface.', scopes: ['FRAME_FILL', 'SHAPE_FILL'], source: 'Semantic', target: 'color/surface/default' },
  { name: 'page-header/base/fg', description: 'Page title.', scopes: ['TEXT_FILL'], source: 'Semantic', target: 'color/content/primary' },
  { name: 'page-header/base/fg-subtitle', description: 'What the page is about.', scopes: ['TEXT_FILL'], source: 'Semantic', target: 'color/content/secondary' },
  { name: 'page-header/base/fg-back', description: 'The way back.', scopes: ['TEXT_FILL'], source: 'Semantic', target: 'color/content/primary' },
  { name: 'page-header/base/border', description: 'Rule under the header.', scopes: ['STROKE_COLOR'], source: 'Semantic', target: 'color/border/subtle' },
  { name: 'page-header/base/border-width', description: 'Thickness of that rule.', scopes: ['STROKE_FLOAT'], source: 'Semantic', target: 'border-width/component/divider' },
  { name: 'page-header/base/padding-x', description: 'Header horizontal padding.', scopes: ['GAP'], source: 'Semantic', target: 'space/component/padding-lg' },
  { name: 'page-header/base/padding-y', description: 'Header vertical padding.', scopes: ['GAP'], source: 'Semantic', target: 'space/component/padding-md' },
  { name: 'page-header/base/gap', description: 'Gap between the way back, the title and the actions.', scopes: ['GAP'], source: 'Semantic', target: 'space/component/gap-md' },
  { name: 'page-header/base/font-size-title', description: 'Page title size.', scopes: ['FONT_SIZE'], source: 'Semantic', target: 'font-size/heading/sm' },
  { name: 'page-header/base/font-size-subtitle', description: 'Subtitle size.', scopes: ['FONT_SIZE'], source: 'Semantic', target: 'font-size/body/md' },
  { name: 'page-header/base/icon-size', description: 'Back arrow box.', scopes: ['WIDTH_HEIGHT'], source: 'Semantic', target: 'size/icon/md' },

  // Tour. A popover that walks someone through the page, with real Buttons in it.
  { name: 'tour/base/bg', description: 'Tour card.', scopes: ['FRAME_FILL', 'SHAPE_FILL'], source: 'Semantic', target: 'color/surface/raised' },
  { name: 'tour/base/fg', description: 'Tour title.', scopes: ['TEXT_FILL'], source: 'Semantic', target: 'color/content/primary' },
  { name: 'tour/base/fg-body', description: 'Tour body.', scopes: ['TEXT_FILL'], source: 'Semantic', target: 'color/content/secondary' },
  { name: 'tour/base/fg-step', description: 'Which stop of how many.', scopes: ['TEXT_FILL'], source: 'Semantic', target: 'color/content/secondary' },
  { name: 'tour/base/radius', description: 'Tour card corner radius.', scopes: ['CORNER_RADIUS'], source: 'Semantic', target: 'radius/component/lg' },
  { name: 'tour/base/padding', description: 'Tour card padding.', scopes: ['GAP'], source: 'Semantic', target: 'space/component/padding-md' },
  { name: 'tour/base/gap', description: 'Gap between a tour title, its body and its actions.', scopes: ['GAP'], source: 'Semantic', target: 'space/component/gap-md' },
  { name: 'tour/base/font-size-title', description: 'Tour title size.', scopes: ['FONT_SIZE'], source: 'Semantic', target: 'font-size/body/lg' },
  { name: 'tour/base/font-size-body', description: 'Tour body size.', scopes: ['FONT_SIZE'], source: 'Semantic', target: 'font-size/body/md' },
  { name: 'tour/base/elevation', description: 'Tour card elevation level.', scopes: ['EFFECT_FLOAT'], source: 'Semantic', target: 'elevation/surface/modal' },

  // Comment. The avatar is a real Avatar instance.
  { name: 'comment/base/bg', description: 'A comment, which sits on the page rather than in a box.', scopes: ['FRAME_FILL', 'SHAPE_FILL'], source: 'Semantic', target: 'color/surface/default' },
  { name: 'comment/base/fg', description: 'What was said.', scopes: ['TEXT_FILL'], source: 'Semantic', target: 'color/content/primary' },
  { name: 'comment/base/fg-author', description: 'Who said it.', scopes: ['TEXT_FILL'], source: 'Semantic', target: 'color/content/primary' },
  { name: 'comment/base/fg-meta', description: 'When.', scopes: ['TEXT_FILL'], source: 'Semantic', target: 'color/content/secondary' },
  { name: 'comment/base/fg-action', description: 'What you can do about it.', scopes: ['TEXT_FILL'], source: 'Semantic', target: 'color/content/link' },
  { name: 'comment/base/gap', description: 'Gap between the avatar and what was said.', scopes: ['GAP'], source: 'Semantic', target: 'space/component/gap-md' },
  { name: 'comment/base/gap-text', description: 'Gap between the author line, the body and the actions.', scopes: ['GAP'], source: 'Semantic', target: 'space/component/gap-xs' },
  { name: 'comment/base/font-size', description: 'Comment body size.', scopes: ['FONT_SIZE'], source: 'Semantic', target: 'font-size/body/md' },
  { name: 'comment/base/font-size-meta', description: 'Author line size.', scopes: ['FONT_SIZE'], source: 'Semantic', target: 'font-size/body/sm' },

  // Transfer. Two panels with real Buttons between them.
  { name: 'transfer/base/bg', description: 'A transfer panel.', scopes: ['FRAME_FILL', 'SHAPE_FILL'], source: 'Semantic', target: 'color/surface/default' },
  { name: 'transfer/base/fg', description: 'A row in it.', scopes: ['TEXT_FILL'], source: 'Semantic', target: 'color/content/primary' },
  { name: 'transfer/header/bg', description: 'The panel header.', scopes: ['FRAME_FILL', 'SHAPE_FILL'], source: 'Semantic', target: 'color/surface/sunken' },
  { name: 'transfer/header/fg', description: 'What the header says.', scopes: ['TEXT_FILL'], source: 'Semantic', target: 'color/content/secondary' },
  { name: 'transfer/base/border', description: 'Panel border.', scopes: ['STROKE_COLOR'], source: 'Semantic', target: 'color/border/default' },
  { name: 'transfer/base/border-width', description: 'Panel border thickness.', scopes: ['STROKE_FLOAT'], source: 'Semantic', target: 'border-width/component/default' },
  { name: 'transfer/base/radius', description: 'Panel corner radius.', scopes: ['CORNER_RADIUS'], source: 'Semantic', target: 'radius/component/md' },
  { name: 'transfer/base/padding-x', description: 'Row horizontal padding.', scopes: ['GAP'], source: 'Semantic', target: 'space/component/padding-md' },
  { name: 'transfer/base/padding-y', description: 'Row vertical padding.', scopes: ['GAP'], source: 'Semantic', target: 'space/component/padding-sm' },
  { name: 'transfer/base/gap', description: 'Gap between the two panels and the buttons between them.', scopes: ['GAP'], source: 'Semantic', target: 'space/component/gap-md' },
  { name: 'transfer/base/font-size', description: 'Row text size.', scopes: ['FONT_SIZE'], source: 'Semantic', target: 'font-size/body/md' },

  // Props the components were missing. antd exposes each of these, and a set that leaves one out
  // is a set a designer has to fake.
  { name: 'switch/base/fg', description: 'The word a switch carries inside its track.', scopes: ['TEXT_FILL'], source: 'Semantic', target: 'color/content/inverse' },
  { name: 'switch/base/font-size', description: 'Size of that word.', scopes: ['FONT_SIZE'], source: 'Semantic', target: 'font-size/body/sm' },
  { name: 'switch/base/padding-x', description: 'Room for it beside the thumb.', scopes: ['GAP'], source: 'Semantic', target: 'space/component/padding-xs', standalone: 'Switch labels are text nodes in Figma, and Figma cannot bind padding on text; code and prototypes use this gap when drawing labelled switch tracks.' },
  { name: 'card/base/fg-extra', description: 'The link a card carries in its top corner.', scopes: ['TEXT_FILL'], source: 'Semantic', target: 'color/content/link' },
  { name: 'card/base/font-size-extra', description: 'Size of that link.', scopes: ['FONT_SIZE'], source: 'Semantic', target: 'font-size/body/sm' },
  { name: 'input/base/fg-suffix', description: 'The affix at the end of a field — a clear button, a unit, a count.', scopes: ['TEXT_FILL'], source: 'Semantic', target: 'color/content/placeholder' },

  // A card tab is a tab in a box rather than a tab under a rule, which needs a surface of its own.
  { name: 'tabs/card/bg', description: 'A resting card tab.', scopes: ['FRAME_FILL', 'SHAPE_FILL'], source: 'Semantic', target: 'color/surface/sunken' },
  { name: 'tabs/card/fg', description: 'Its label.', scopes: ['TEXT_FILL'], source: 'Semantic', target: 'color/content/secondary' },
  { name: 'tabs/card/bg-selected', description: 'The card tab you are on, which reads as part of the panel below it.', scopes: ['FRAME_FILL', 'SHAPE_FILL'], source: 'Semantic', target: 'color/surface/default' },
  { name: 'tabs/card/border', description: 'Card tab border.', scopes: ['STROKE_COLOR'], source: 'Semantic', target: 'color/border/subtle' },
  { name: 'tabs/card/border-width', description: 'Its thickness.', scopes: ['STROKE_FLOAT'], source: 'Semantic', target: 'border-width/component/default' },
  { name: 'tabs/card/radius', description: 'Card tab corner radius.', scopes: ['CORNER_RADIUS'], source: 'Semantic', target: 'radius/component/sm' },

  // A vertical stepper runs its connector down rather than across.
  { name: 'steps/base/connector-width', description: 'Connector thickness when a stepper runs downwards.', scopes: ['WIDTH_HEIGHT'], source: 'Semantic', target: 'border-width/component/default' },
  { name: 'steps/base/connector-length', description: 'How far a vertical connector reaches to the next step.', scopes: ['WIDTH_HEIGHT'], source: 'Semantic', target: 'space/component/padding-lg' },

  // Ant Design Vue overview completion. These sets are lightweight primitives or service
  // components, but they still need named internals so designers do not rebuild them by hand.
  { name: 'layout/base/bg', description: 'Layout container surface.', scopes: ['FRAME_FILL', 'SHAPE_FILL'], source: 'Semantic', target: 'color/surface/default' },
  { name: 'layout/base/fg', description: 'Layout label text.', scopes: ['TEXT_FILL'], source: 'Semantic', target: 'color/content/secondary' },
  { name: 'layout/accent/bg', description: 'Layout region preview surface.', scopes: ['FRAME_FILL', 'SHAPE_FILL'], source: 'Semantic', target: 'color/surface/sunken' },
  { name: 'layout/accent/fg', description: 'Text on a layout region preview.', scopes: ['TEXT_FILL'], source: 'Semantic', target: 'color/content/secondary', standalone: 'layout/base/fg already draws the sample text; this keeps the bg/fg role pair complete for code consumers.' },
  { name: 'layout/base/border', description: 'Layout primitive border.', scopes: ['STROKE_COLOR'], source: 'Semantic', target: 'color/border/subtle' },
  { name: 'layout/base/border-width', description: 'Layout primitive border thickness.', scopes: ['STROKE_FLOAT'], source: 'Semantic', target: 'border-width/component/default' },
  { name: 'layout/base/radius', description: 'Layout primitive corner radius.', scopes: ['CORNER_RADIUS'], source: 'Semantic', target: 'radius/component/md' },
  { name: 'layout/base/padding', description: 'Layout primitive padding.', scopes: ['GAP'], source: 'Semantic', target: 'space/component/padding-md' },
  { name: 'layout/base/gap', description: 'Gap between layout regions.', scopes: ['GAP'], source: 'Semantic', target: 'space/component/gap-md' },
  { name: 'layout/base/font-size', description: 'Layout primitive label size.', scopes: ['FONT_SIZE'], source: 'Semantic', target: 'font-size/body/sm' },
  { name: 'layout/splitter/line', description: 'Splitter divider line.', scopes: ['FRAME_FILL', 'SHAPE_FILL'], source: 'Semantic', target: 'color/border/default' },
  { name: 'layout/splitter/handle', description: 'Splitter handle.', scopes: ['FRAME_FILL', 'SHAPE_FILL'], source: 'Semantic', target: 'color/action/primary/bg' },
  { name: 'layout/splitter/size', description: 'Splitter line thickness.', scopes: ['WIDTH_HEIGHT'], source: 'Semantic', target: 'border-width/component/emphasis' },

  { name: 'flex/base/gap', description: 'Default gap used by Flex compositions.', scopes: ['GAP'], source: 'Semantic', target: 'space/component/gap-md', standalone: 'Flex reuses layout/base/gap in the sample; this family token is consumed by app code when mapping AntDV props.' },
  { name: 'grid/base/gap', description: 'Default gutter used by Grid compositions.', scopes: ['GAP'], source: 'Semantic', target: 'space/component/gap-md', standalone: 'Grid reuses layout/base/gap in the sample; this family token is consumed by app code when mapping AntDV props.' },
  { name: 'space/base/gap', description: 'Default Space gap.', scopes: ['GAP'], source: 'Semantic', target: 'space/component/gap-md', standalone: 'Space composes children; designers apply this gap between instances.' },
  { name: 'splitter/base/size', description: 'Default Splitter handle thickness.', scopes: ['WIDTH_HEIGHT'], source: 'Semantic', target: 'border-width/component/emphasis', standalone: 'The preview uses layout/splitter/size for backward compatibility; app code maps Splitter to this family token.' },
  { name: 'auto-complete/base/icon-size', description: 'AutoComplete trailing icon slot.', scopes: ['WIDTH_HEIGHT'], source: 'Semantic', target: 'size/icon/sm', standalone: 'AutoComplete reuses Select anatomy in the Figma set; this keeps the component family explicit for code.' },
  { name: 'mentions/base/trigger', description: 'Mentions trigger text colour.', scopes: ['TEXT_FILL'], source: 'Semantic', target: 'color/content/link', standalone: 'The base set reuses Input anatomy; mention triggers are styled in composed text and code.' },

  { name: 'color-picker/base/swatch', description: 'Colour preview swatch.', scopes: ['FRAME_FILL', 'SHAPE_FILL'], source: 'Semantic', target: 'color/action/primary/bg' },
  { name: 'color-picker/base/checker', description: 'Transparency checker surface.', scopes: ['FRAME_FILL', 'SHAPE_FILL'], source: 'Semantic', target: 'color/surface/sunken' },

  { name: 'watermark/base/fg', description: 'Watermark text.', scopes: ['TEXT_FILL'], source: 'Semantic', target: 'color/content/disabled' },
  { name: 'watermark/base/font-size', description: 'Watermark text size.', scopes: ['FONT_SIZE'], source: 'Semantic', target: 'font-size/body/md' },

  ...serviceComponentTokens('affix', 'Affix'),
  ...serviceComponentTokens('app', 'App'),
  ...serviceComponentTokens('config-provider', 'ConfigProvider'),
  ...serviceComponentTokens('util', 'Util')
];

const COMPONENT_MODE = { id: 'default', name: 'Default' };

type ComponentTargetMap = Record<string, { source: ComponentTokenDefinition['source']; target: string }>;

export function deriveComponentMap(library: TokenLibrary): ComponentTargetMap {
  return Object.fromEntries(
    COMPONENT_DEFINITIONS.map((definition) => {
      const alias = asAlias(findVariableValue(library, 'COMPONENT', definition.name, 0));
      const source = alias?.collectionName;
      const usable = source === 'Semantic' || source === 'Brand';
      return [
        definition.name,
        usable && alias ? { source, target: alias.variableName } : { source: definition.source, target: definition.target }
      ];
    })
  );
}

export function createInitialComponentMap(): ComponentTargetMap {
  return Object.fromEntries(
    COMPONENT_DEFINITIONS.map((definition) => [definition.name, { source: definition.source, target: definition.target }])
  );
}

function toVariableId(name: string): string {
  return `component-${name.replace(/[/.]/g, '-')}`;
}

function toCssVariable(name: string): string {
  return `var(--${name.replace(/\//g, '-')})`;
}

/**
 * Colour and numeric roles now share the Semantic collection, so the source collection no
 * longer tells them apart — the target's family does. `color/` and `brand/` are colours;
 * every other family (space, radius, size, font-size, opacity, elevation…) is numeric.
 */
function resolvedTypeOf(target: string): DesignVariable['resolvedType'] {
  return target.startsWith('color/') || target.startsWith('brand/') ? 'COLOR' : 'FLOAT';
}

export function createComponentVariables(targetMap: ComponentTargetMap): DesignVariable[] {
  return COMPONENT_DEFINITIONS.map((definition) => {
    const binding = targetMap[definition.name] ?? definition;
    return {
      id: toVariableId(definition.name),
      name: definition.name,
      resolvedType: resolvedTypeOf(binding.target),
      description: definition.description,
      scopes: definition.scopes,
      codeSyntax: [{ platform: 'WEB', value: toCssVariable(definition.name) }],
      valuesByMode: {
        [COMPONENT_MODE.id]: {
          type: 'VARIABLE_ALIAS' as const,
          collectionName: binding.source,
          variableName: binding.target
        }
      }
    };
  });
}

export function updateComponentCollection(library: TokenLibrary, variables: DesignVariable[]): TokenLibrary {
  const componentCollection: VariableCollection = {
    id: 'collection-component',
    name: 'Component',
    role: 'COMPONENT',
    sortOrder: 5,
    hiddenFromPublishing: true,
    allowedConsumer: 'COMPONENT_INTERNAL',
    description: 'Component-internal tokens. Every value aliases Semantic, Spacing or Brand, never a primitive.',
    modes: [{ ...COMPONENT_MODE }],
    variables
  };

  const hasComponent = library.variables.collections.some((collection) => collection.role === 'COMPONENT');

  return {
    ...library,
    meta: { ...library.meta, updatedAt: new Date().toISOString() },
    variables: {
      ...library.variables,
      collections: hasComponent
        ? library.variables.collections.map((collection) =>
            collection.role === 'COMPONENT' ? { ...collection, ...componentCollection } : collection
          )
        : [...library.variables.collections, componentCollection].sort((a, b) => a.sortOrder - b.sortOrder)
    }
  };
}

function getConsumableNames(library: TokenLibrary, collectionName: string): string[] {
  return (
    library.variables.collections
      .find((collection) => collection.name === collectionName)
      ?.variables.map((variable) => variable.name)
      .sort() ?? []
  );
}

export function ComponentSetupPanel({
  library,
  onLibraryChange,
  copy,
  onDirtyChange
}: {
  library: TokenLibrary;
  onLibraryChange: (library: TokenLibrary) => void;
  copy: AppCopy;
  onDirtyChange?: (dirty: boolean) => void;
}) {
  const [targetMap, setTargetMap] = useState<ComponentTargetMap>(() => deriveComponentMap(library));
  const [synced, setSynced] = useState(false);
  const dirty = useMemo(
    () => JSON.stringify(targetMap) !== JSON.stringify(deriveComponentMap(library)),
    [targetMap, library]
  );

  useEffect(() => {
    onDirtyChange?.(dirty);
  }, [dirty, onDirtyChange]);
  /**
   * `<details>` keeps its children mounted whether it is open or not, so this reference table
   * was in the DOM from first paint even though it starts collapsed. It is built on demand now.
   */
  const [tableOpen, setTableOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('');
  const [modifiedOnly, setModifiedOnly] = useState(false);
  const [issuesOnly, setIssuesOnly] = useState(false);
  const deferredQuery = useDeferredValue(query);
  const componentVariables = useMemo(() => createComponentVariables(targetMap), [targetMap]);
  const text = copy.variables.component;

  const optionsBySource = useMemo(
    () => ({
      'Semantic': getConsumableNames(library, 'Semantic'),
      'Brand': getConsumableNames(library, 'Brand')
    }),
    [library]
  );
  const categories = useMemo(
    () => Array.from(new Set(COMPONENT_DEFINITIONS.map((definition) => definition.name.split('/')[0]).filter(Boolean))).sort(),
    []
  );
  const visibleDefinitions = useMemo(() => {
    const normalizedQuery = deferredQuery.trim().toLowerCase();

    return COMPONENT_DEFINITIONS.filter((definition) => {
      const binding = targetMap[definition.name] ?? definition;
      const options = optionsBySource[binding.source];
      const tokenCategory = definition.name.split('/')[0] ?? '';
      const modified = binding.target !== definition.target;
      const issue = !options.includes(binding.target);
      const matchesQuery =
        !normalizedQuery ||
        definition.name.toLowerCase().includes(normalizedQuery) ||
        binding.target.toLowerCase().includes(normalizedQuery) ||
        binding.source.toLowerCase().includes(normalizedQuery) ||
        definition.scopes.some((scope) => scope.toLowerCase().includes(normalizedQuery));

      return (
        matchesQuery &&
        (!category || tokenCategory === category) &&
        (!modifiedOnly || modified) &&
        (!issuesOnly || issue)
      );
    });
  }, [category, deferredQuery, issuesOnly, modifiedOnly, optionsBySource, targetMap]);

  function updateTarget(tokenName: string, target: string): void {
    setTargetMap((current) => ({ ...current, [tokenName]: { ...current[tokenName], target } }));
  }

  function syncComponent(): void {
    onLibraryChange(updateComponentCollection(library, componentVariables));
    setSynced(true);
    window.setTimeout(() => setSynced(false), 1600);
  }

  return (
    <div className="semantic-setup">
      <div className="primitive-setup__intro">
        <div>
          <p className="eyebrow">{text.eyebrow}</p>
          <h3>{text.title}</h3>
          <p>{text.description}</p>
        </div>
        <Button type="button" onClick={syncComponent}>
          {synced ? text.synced : text.syncToComponent}
        </Button>
      </div>

      <Disclosure
        title={copy.disclosure.roleTable}
        meta={`${COMPONENT_DEFINITIONS.length} ${copy.disclosure.tokens}`}
        onToggle={setTableOpen}
      >
        {tableOpen ? (
          <div className="token-browser">
            <TokenFilterBar
              query={query}
              onQueryChange={setQuery}
              categories={categories}
              category={category}
              onCategoryChange={setCategory}
              modifiedOnly={modifiedOnly}
              onModifiedOnlyChange={setModifiedOnly}
              issuesOnly={issuesOnly}
              onIssuesOnlyChange={setIssuesOnly}
              visibleCount={visibleDefinitions.length}
              totalCount={COMPONENT_DEFINITIONS.length}
              copy={copy.tokenFilters}
            />
            {visibleDefinitions.length > 0 ? (
              <div className="semantic-table">
                <div className="semantic-table__row semantic-table__row--head">
                  <span>{text.token}</span>
                  <span>{text.source}</span>
                  <span>{text.target}</span>
                  <span>{copy.variables.semantic.scopes}</span>
                </div>
                {visibleDefinitions.map((definition) => {
                  const binding = targetMap[definition.name] ?? definition;
                  const options = optionsBySource[binding.source];
                  const modified = binding.target !== definition.target;
                  const issue = !options.includes(binding.target);
                  return (
                    <div
                      key={definition.name}
                      className={`semantic-table__row${issue ? ' semantic-table__row--issue' : ''}`}
                    >
                      <strong>
                        {definition.name}
                        {modified ? <span className="token-state token-state--modified">{copy.tokenFilters.modified}</span> : null}
                        {issue ? <span className="token-state token-state--issue">{copy.tokenFilters.issue}</span> : null}
                      </strong>
                      <span className="scope-list">{binding.source}</span>
                      <TokenSelect
                        value={binding.target}
                        options={options}
                        onChange={(target) => updateTarget(definition.name, target)}
                        ariaLabel={definition.name}
                      />
                      <span className="scope-list">{definition.scopes.join(', ')}</span>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="token-filter-empty">
                <strong>{copy.tokenFilters.emptyTitle}</strong>
                <span>{copy.tokenFilters.emptyDescription}</span>
              </div>
            )}
          </div>
        ) : null}
      </Disclosure>
    </div>
  );
}

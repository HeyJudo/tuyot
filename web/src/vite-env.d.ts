/// <reference types="vite/client" />

declare module "@phosphor-icons/react" {
  import type { ComponentType, SVGProps } from "react";

  export type IconWeight = "thin" | "light" | "regular" | "bold" | "fill" | "duotone";

  export interface IconProps extends SVGProps<SVGSVGElement> {
    alt?: string;
    color?: string;
    size?: string | number;
    weight?: IconWeight;
    mirrored?: boolean;
  }

  export type Icon = ComponentType<IconProps>;

  export const ArrowCounterClockwise: Icon;
  export const ArrowDown: Icon;
  export const ArrowLeft: Icon;
  export const ArrowRight: Icon;
  export const ArrowUpRight: Icon;
  export const CaretDown: Icon;
  export const ChartScatter: Icon;
  export const CheckCircle: Icon;
  export const MagnifyingGlass: Icon;
  export const MapTrifold: Icon;
  export const MinusCircle: Icon;
  export const SlidersHorizontal: Icon;
  export const Drop: Icon;
  export const Grains: Icon;
  export const Planet: Icon;
  export const Scales: Icon;
  export const SunDim: Icon;
  export const Target: Icon;
  export const Thermometer: Icon;
  export const Warning: Icon;
  export const WarningCircle: Icon;
  export const X: Icon;
}

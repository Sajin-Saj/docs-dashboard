import type { SVGProps } from "react";

type IconProps = SVGProps<SVGSVGElement> & { size?: number };

function base({ size = 18, ...props }: IconProps) {
  return {
    width: size, height: size, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 1.9,
    strokeLinecap: "round" as const, strokeLinejoin: "round" as const, "aria-hidden": true, ...props,
  };
}

export function IconLogo(props: IconProps) {
  return (
    <svg width={props.size ?? 18} height={props.size ?? 18} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M5 4.5h9.5L19 9v10.5H5V4.5Z" stroke="currentColor" strokeWidth="1.9" strokeLinejoin="round" />
      <path d="M8 12h8M8 15.5h5" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" />
      <path d="M14 4.5V9h5" stroke="currentColor" strokeWidth="1.9" strokeLinejoin="round" />
    </svg>
  );
}
export function IconUpload(props: IconProps) {
  return (
    <svg {...base(props)}>
      <path d="M12 16V4" /><path d="m7 9 5-5 5 5" /><path d="M4 16.5v1.5A2 2 0 0 0 6 20h12a2 2 0 0 0 2-2v-1.5" />
    </svg>
  );
}
export function IconChat(props: IconProps) {
  return (
    <svg {...base(props)}>
      <path d="M21 12a8 8 0 0 1-8 8H5l-2 2V12a8 8 0 0 1 8-8h2a8 8 0 0 1 8 8Z" /><path d="M8.5 12h.01M12 12h.01M15.5 12h.01" />
    </svg>
  );
}
export function IconCheck(props: IconProps) {
  return <svg {...base(props)}><path d="m5 12.5 4.5 4.5L19 7.5" /></svg>;
}
export function IconX(props: IconProps) {
  return <svg {...base(props)}><path d="M6 6l12 12M18 6 6 18" /></svg>;
}
export function IconAlert(props: IconProps) {
  return <svg {...base(props)}><path d="M12 8v5" /><path d="M12 16.5h.01" /><path d="M10.3 4.2 2.8 17.5A2 2 0 0 0 4.5 20.5h15a2 2 0 0 0 1.7-3L13.7 4.2a2 2 0 0 0-3.4 0Z" /></svg>;
}
export function IconFile(props: IconProps) {
  return (
    <svg {...base(props)}>
      <path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8Z" /><path d="M14 3v5h5" /><path d="M9 13h6M9 17h4" />
    </svg>
  );
}
export function IconArrowRight(props: IconProps) {
  return <svg {...base(props)}><path d="M5 12h14" /><path d="m13 6 6 6-6 6" /></svg>;
}
export function IconPlus(props: IconProps) {
  return <svg {...base(props)}><path d="M12 5v14M5 12h14" /></svg>;
}
export function IconTrash(props: IconProps) {
  return <svg {...base(props)}><path d="M4 7h16" /><path d="M9 7V4h6v3" /><path d="M6.5 7 7.5 20h9l1-13" /><path d="M10 11v5M14 11v5" /></svg>;
}
export function IconSend(props: IconProps) {
  return <svg {...base(props)}><path d="M21 3 10.5 13.5" /><path d="M21 3l-6.5 18-4-7.5L3 9.5 21 3Z" /></svg>;
}
export function IconSpark(props: IconProps) {
  return <svg {...base(props)}><path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M18.4 5.6l-2.1 2.1M7.7 16.3l-2.1 2.1" /><circle cx="12" cy="12" r="3.2" /></svg>;
}
export function IconShield(props: IconProps) {
  return <svg {...base(props)}><path d="M12 3 5 6v5c0 4.4 3 8.3 7 10 4-1.7 7-5.6 7-10V6l-7-3Z" /><path d="m9 12 2 2 4-4" /></svg>;
}
export function IconClock(props: IconProps) {
  return <svg {...base(props)}><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></svg>;
}
export function IconArrowLeft(props: IconProps) {
  return <svg {...base(props)}><path d="M19 12H5" /><path d="m11 6-6 6 6 6" /></svg>;
}

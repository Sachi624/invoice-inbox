const paths = {
  back: "M15 5.5 8.5 12 15 18.5",
  bin: "M4.5 7h15M9.5 7V4.5h5V7M6.5 7l.8 12.5h9.4L17.5 7M10.2 10.5v5.5M13.8 10.5v5.5",
  chevron: "M9 5.5 15.5 12 9 18.5",
  upload: "M12 15.5v-11M7.5 9 12 4.5 16.5 9M4.5 15.5v4h15v-4",
};

export default function Icon({ name }: { name: keyof typeof paths }) {
  return (
    <svg className="icon" viewBox="0 0 24 24" aria-hidden="true">
      <path d={paths[name]} />
    </svg>
  );
}

export {};
  import { formatSize } from '$lib/request';

  interface Props {
    title: string;
    files: ReadonlyArray<{ fileName: string; size: number | null; url: string }>;
    zip: { fileName: string; url: string } | null;
    /** A download was started. */
    onkept: () => void;
    /** Takes the focus once the files are there. */
    heading: HTMLElement | null;
  }
  let { title, files, zip, onkept, heading = $bindable() }: Props = $props();

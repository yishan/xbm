/** Our own procedural cover images (示例数据), 800x800. */
import coverDusk from "@/assets/cover-dusk.jpg";
import coverTide from "@/assets/cover-tide.jpg";
import coverMoss from "@/assets/cover-moss.jpg";

export type CoverId = "dusk" | "tide" | "moss";

export type Cover = { id: CoverId; name: string; src: string };

export const COVERS: readonly { id: string; name: string; src: string }[] = [
  { id: "dusk", name: "Dusk", src: coverDusk },
  { id: "tide", name: "Tide", src: coverTide },
  { id: "moss", name: "Moss", src: coverMoss },
];

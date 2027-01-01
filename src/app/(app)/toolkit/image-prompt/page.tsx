import { ToolkitRunner } from "@/components/toolkit-runner";

export default function Page() {
  return (
    <ToolkitRunner
      task="image-prompt"
      title="Image Prompt Generator"
      description="Turn a rough idea into a polished prompt for Midjourney, Flux, DALL-E or Stable Diffusion."
    />
  );
}

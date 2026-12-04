import { useEffect } from "react";
import { content } from "../../helpers/content.ts";
import LightStream from "./LightStream.tsx";

type Props = {
  /** Start the video playing (sound already agreed to). */
  autoplay: boolean;
  /** The visitor pressed play on the video (counts as agreeing to sound). */
  onPlay: () => void;
};

/** Light mode: the pixel lo-fi stream, its chat and the about panel. */
const LightTheme = ({ autoplay, onPlay }: Props) => {
  useEffect(() => {
    document.title = content.common.documentTitle.light;
  }, []);

  return <LightStream autoplay={autoplay} onPlay={onPlay} />;
};

export default LightTheme;

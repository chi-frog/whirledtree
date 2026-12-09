import { useState } from "react";

const usePointerover = () => {
  const [pointerover, setPointerover] = useState<boolean>(false);

  const pointerEnter = () => setPointerover(true);
  const pointerLeave = () => setPointerover(false);

  return {
    pointerover,
    pointerEnter,
    pointerLeave,
  }
};

export default usePointerover;
'use client'

import usePointerover from "@/hooks/usePointerover";
import { PointerEventHandler, useRef } from "react";

type Props = {
  dir:'left'|'right',
  visible:boolean,
  onClick:PointerEventHandler,
};
const ModalArrow:React.FC<Props> = ({
  dir,
  visible,
  onClick
}) => {
  const {pointerover, pointerEnter, pointerLeave} = usePointerover();
  const lastPointerDown = useRef<{x:number, y:number}|undefined>(undefined);

  const pointerDown:PointerEventHandler = (e) => {
    lastPointerDown.current = {x:e.clientX, y:e.clientY};
  };

  const pointerUp:PointerEventHandler = (e) => {
    if (!lastPointerDown.current) return;

    if (Math.abs(e.clientX-lastPointerDown.current.x) <= 5 &&
        Math.abs(e.clientY-lastPointerDown.current.y) <= 5)
      onClick(e)
    lastPointerDown.current = undefined;
  };

  return (
    <div
      onPointerEnter={pointerEnter}
      onPointerLeave={pointerLeave}
      onPointerDown={pointerDown}
      onPointerUp={pointerUp}
      title='Go to next card'
      style={{
        userSelect:'none',
        backgroundColor:'red',
        position:'absolute',
        width:'30px',
        height:'30px',
        opacity:(visible) ? 1 : 0,
        left:(dir === 'left') ? '10px' : 'calc(100vw - 45px)',
        top:'calc(50vh - 15px)',
        transform:(pointerover) ? 'scale(120%)' : '',
        transition:'transform 0.2s ease-in-out, opacity 0.2s ease-in-out',
        cursor:'pointer',
      }}>
    </div>
  );
};

export default ModalArrow;
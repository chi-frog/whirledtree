'use client'

import { _wpoint } from "@/helpers/wpoint";
import { isCardDoublesided, MagicCard, MagicPrint } from "../types/default";
import { memo, PointerEventHandler, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { DragStage, useDragContext } from "../../general/DragProvider";
import useCardRotate from "@/hooks/magic/useCardRotate";
import useCardDrag from "@/hooks/useCardDrag";
import { cardAspectRatio } from "@/hooks/magic/useMagicCards";
import { motion } from "framer-motion";
import { useIsCardInModal, useModalContext } from "../../general/ModalProvider";
import CardFace from "../card/CardFace";
import DoublesidedOverlay from "./DoublesidedOverlay";
import useExternalData from "@/hooks/useExternalData";
import { transformPrint } from "@/helpers/magic/transformMagicCard";
import { useCardRepositoryContext } from "../../general/CardRepoProvider";
import { cardBackUri } from "@/app/page";
import { useImageStorageContext } from "@/components/general/ImageStorageProvider";

export type CardLocation =
  'view' | 'modal';
type Props = {
  location:CardLocation,
  widthString?:string,
  heightString?:string,
  card:MagicCard,
  updateReversed:(reversed:boolean)=>void,
  visible?:boolean,
  dontAnimate?:boolean,
};
export const Card:React.FC<Props> = memo(function Card({
    location,
    widthString,
    heightString,
    card,
    updateReversed,
    visible=true,
    dontAnimate=false,
  }:Props) {
  // Consider making this a ref
  const [isRaised, setIsRaised] = useState(false);
  const isAnimating = useRef<{s:boolean, img:string|undefined}>({s:false, img:undefined});
  const [node, setNode] = useState<HTMLDivElement|null>(null);

  const {subDrag, startDragging, dragStateRef} = useDragContext();
  const onDragEnd = useCallback(() => { setIsRaised(false) }, []);
  const [dragState, startDraggingCard] = useCardDrag(startDragging, dragStateRef, onDragEnd);
  const [rotateState, rotateStateRef, startRotating, forceRotate] =
    useCardRotate(node, subDrag, startDragging, dragStateRef);

  const mousedoverRef = useRef<boolean>(false);
  const [mousedover, setMousedover] = useState<boolean>(false);
  const ref = useCallback((el:HTMLDivElement|null) => setNode(el), []);
  const raf = useRef<number>(-1);
  const lastMousePress = useRef<React.PointerEvent|undefined>(undefined);

  const {addPrint, findPrint} = useCardRepositoryContext();
  const [printsError, printsLoaded, rawPrints] =
    useExternalData<[string, MagicPrint]>(
      card.printsUri,
      transformPrint, {
        onTransform:([printId, print])=>
          addPrint({...card, printId}, print),
        signal:(location === 'view') ? isRaised : true
      });
  
  const {showModal} = useModalContext();
  const isInModal = useIsCardInModal(card.name);

  const reversed = useMemo(() => card.reversed, [card.reversed]);
  const flipping = useMemo(() => (rotateState.angle > 90), [rotateState.angle]);
  const showFront = useMemo(() =>
      ((!reversed && !flipping) ||
       (reversed && flipping)), [reversed, flipping]);

  const x = useMemo(() => 
    (dragState) ? (dragState.point.x - dragState.start.x) : 0, [dragState]);
  const y = useMemo(() =>
    (dragState) ? (dragState.point.y - dragState.start.y) : 0, [dragState]);
  const angle = useMemo(() =>
    (dragState) ? (dragState.angle) : 0, [dragState]);
  const dragging = useMemo(() =>
    (dragState) ? (dragState.stage === DragStage.ACTIVE) : 0, [dragState?.stage]);
  const [imageFadeDisabled, setImageFadeDisabled] = useState<boolean>(false);

  const glow = useCallback((version:boolean) => {
    if (!node) return;

    cancelAnimationFrame(raf.current);

    let opacity = 0;
    let opacityGoingUp = true;
    let opacityFirstPass = true;
    let opacityRate = 0.008;
    node.style.outline = "1px solid rgb(146, 148, 248)";
    node.style.boxShadow = `0px 0px 10px 4px rgba(146, 148, 248, ${opacity})`;
    if (!dragging && (location === 'view'))
      node.style.top = "-3px";

    const change = () => {
      if(opacityGoingUp) {
        opacity += (opacityFirstPass) ? opacityRate*15 : opacityRate;
        if (opacity >= 1) {
          opacityGoingUp = false;
          opacityFirstPass = false;
        }
      } else {
        opacity -= opacityRate;
        if (opacity <= 0.7)
          opacityGoingUp = true;
      }

      const selectedBoxShadow = `0px 0px 15px 10px rgba(253, 220, 92, ${opacity})`;
      const mouseoverBoxShadow = `0px 0px 10px 4px rgba(146, 148, 248, ${opacity})`;

      node.style.boxShadow = (version) ?
        selectedBoxShadow:
        mouseoverBoxShadow;

      raf.current = requestAnimationFrame(change);
    };

    raf.current = requestAnimationFrame(change);

    return () => cancelAnimationFrame(raf.current);
  }, [node]);

  const handleCardPointerEnter = () => {
    if (isAnimating.current.s)
      return;
    glow(false);
    mousedoverRef.current = true;
    setMousedover(true);
  };

  const handleCardPointerLeave = () => {
    if ((!node)) return;

    if (location !== "modal")
      node.style.outline = '1px solid rgba(255, 255, 255, 0.7)'
    else
      node.style.outline = "";
    node.style.boxShadow = "none";
    node.style.position = "auto";
    node.style.top = "";

    mousedoverRef.current = false;
    lastMousePress.current = undefined;
    setMousedover(false);
    cancelAnimationFrame(raf.current);
  };

  const handleCardPointerMove = useCallback((e:React.PointerEvent) => {
    if ((lastMousePress.current) &&
        (dragStateRef.current.stage === DragStage.INACTIVE) &&
        !(e.clientX === lastMousePress.current.clientX) &&
        !(e.clientY === lastMousePress.current.clientY))
      startDraggingCard(lastMousePress.current);
  }, []);

  const handleCardPointerDown = useCallback((e:React.PointerEvent) => {
    e.stopPropagation();

    if (e.button !== 0) return;

    setIsRaised(true);
    glow(true);
    lastMousePress.current = e;
    console.info('card', card);
  }, [glow]);

  const handleCardPointerUp = useCallback((e:React.PointerEvent) => {
    if (e.button !== 0) return;

    if ((lastMousePress.current) &&
        (e.clientX === lastMousePress.current.clientX) &&
        (e.clientY === lastMousePress.current.clientY) &&
        (!(location === 'modal'))) {
      showModal(card);
      setIsRaised(false);
      cancelAnimationFrame(raf.current);
      if (node)
        node.style.boxShadow = "none";
    }

    lastMousePress.current = undefined;
  }, [showModal, card]);

  const handleRotationPointerDown = useCallback((e:React.PointerEvent<Element>, dir:-1|1|undefined=undefined) => {
    e.preventDefault();
    e.stopPropagation();
  
    if (e.button !== 0) return;
  
    if (!dir) dir = (reversed) ? -1 : 1
    startRotating(e, dir);
    lastMousePress.current = e;
  }, [reversed, node]);

  const handleRotationPointerUp:PointerEventHandler = useCallback((e) => {
    e.preventDefault();
    e.stopPropagation();

    if (e.button !== 0) return;

    if ((lastMousePress.current) &&
        (e.clientX === lastMousePress.current.clientX) &&
        (e.clientY === lastMousePress.current.clientY)) {
      updateReversed(!reversed)
      forceRotate(180);
      lastMousePress.current = undefined;
      setImageFadeDisabled(true);
      return;
    }

    lastMousePress.current = undefined;

    const angle = rotateStateRef.current.angle;
    if (angle > 90) {
      updateReversed(!reversed)
      forceRotate(180 - angle);
      setImageFadeDisabled(true);
    }
  }, [node, reversed]);

  useEffect(() => {
    if ((rotateState.stage === DragStage.INACTIVE) &&
        (imageFadeDisabled)) {
      console.log('reenable image fade');
      setImageFadeDisabled(false);
    }
  }, [rotateState]);

  const rotationBar = useCallback((left:string='0', dir:-1|1=1) => {
    return (
      <div
        className="leftSideRotate"
        onPointerDown={(e) => handleRotationPointerDown(e, dir)}
        onPointerUp={handleRotationPointerUp}
        style={{
          width:"10px",
          height:"100%",
          backgroundColor:'transparent',
          position:'absolute',
          left:left,
          zIndex:10,
          cursor:'url("images/Cursor_Rotate.svg") 16 16, auto',
        }}
        />
    )
  }, [handleRotationPointerUp, handleRotationPointerDown]);

  const print = findPrint(card.oracleId, card.printId);

  const frontImgSrc = useMemo(() => {
    if (!print) return cardBackUri;

    const largeImg = print.imageUris.front.large;
    if (largeImg !== '') return largeImg;

    return print.imageUris.front.small;
  }, [card, print]);

  const backImgSrc = useMemo(() => {
    if (!card.back || !print) return cardBackUri;

    const largeImg = print.imageUris.back?.large;
    if (largeImg && largeImg !== '') return largeImg;

    return print.imageUris.back?.small;
  }, [card, print]);

  const { hasImage, addSignal } = useImageStorageContext();

  const currentSrc = showFront ? frontImgSrc : backImgSrc;

  // true once this card has shown a real image; never resets
  const [hasLoadedOnce, setHasLoadedOnce] = useState(() => !!currentSrc && (hasImage(currentSrc) || (currentSrc === 'magic/defaultCardBack.png')));

  useEffect(() => {
    if (hasLoadedOnce || !currentSrc) return;

    if (hasImage(currentSrc)) {
      setHasLoadedOnce(true);
      return;
    }
    addSignal(currentSrc, setHasLoadedOnce);
  }, [currentSrc, hasLoadedOnce]);

  //console.log('inModal' + isInModal + ' showFront:' + showFront + ' loc:' + location + ' oId:' + card.oracleId);

  return (
    <motion.div
      layoutId={((location === 'view' && isInModal) ||
                 (dontAnimate)) ? undefined :
                                  `outer-${card.oracleId}`}
      layout={!dragging}
      transition={{ type: "spring", stiffness: 300, damping: 30 }}
      onLayoutAnimationComplete={() => {
        setIsRaised(false);
        if (location === 'view') return;
        isAnimating.current.s = false;
        isAnimating.current.img = undefined;
      }}
      onLayoutAnimationStart={() => {
        setIsRaised(true);
        if (location === 'view') return;
        isAnimating.current.s = true;
        isAnimating.current.img = '';
      }}
      style={{
        cursor:'pointer',
        margin:(location === 'view') ? '5px' : '0px',
        width:widthString,
        height:heightString,
        aspectRatio:cardAspectRatio,
        position:(location === 'modal') ? 'absolute' : 'relative',
        zIndex: (isRaised) ? 30 : 0,
        opacity: ((!visible) ||
                  (location === 'view' && isInModal) ||
                  (!hasLoadedOnce)) ? 0 : 1,
        pointerEvents: ((!visible) || (location === 'view' && isInModal)) ? 'none' : undefined,
      }}>
      <div
        ref={ref}
        onPointerEnter={handleCardPointerEnter}
        onPointerLeave={handleCardPointerLeave}
        onPointerDown={handleCardPointerDown}
        onPointerUp={handleCardPointerUp}
        onPointerMove={handleCardPointerMove}
        style={{
          width:'100%',
          height:'100%',
          position:'relative',
          overflow:'hidden',
          transition:'outline 1s ease-in-out',
          borderRadius:(location ==='view') ? '12px' : '20px',
          outline: (location !== "modal") ?
            '1px solid rgba(255, 255, 255, 0.7)' :
            'none',
          transform:
            (dragState && dragState.stage !== DragStage.INACTIVE) ?
              `translate3d(${x}px, ${y}px, 0) perspective(1000px) rotate3d(0, 1, 0, ${(angle) ? angle.x : 0}deg) rotate3d(1, 0, 0, ${(angle) ? angle.y*-1 : 0}deg)` :
            (rotateState.stage !== DragStage.INACTIVE) ?
              (!flipping) ?
                `rotate3d(0, 1, 0, ${rotateState.angle}deg)` :
                `rotate3d(0, 1, 0, ${180 - rotateState.angle}deg)` :
              '',
        }}>
        <CardFace loc={location} src={showFront ? frontImgSrc : backImgSrc} visible={true} fadeDisabled={imageFadeDisabled}/>
        {isCardDoublesided(card) &&
          <DoublesidedOverlay 
            cardMousedover={mousedover}
            node={node}
            set={card.set}
            showFront={showFront}
            pointerDown={handleRotationPointerDown}
            pointerUp={handleRotationPointerUp}/>
        }
        {rotationBar("", 1)}
        {rotationBar("calc(100% - 10px)", -1)}
      </div>
      {location === 'view' && (
        <motion.div
          layoutId={`inner-${card.oracleId}`}
          transition={{ type: "spring", stiffness: 300, damping: 30 }}
          style={{
            position: 'absolute',
            inset: 0,        // matches the card's own bounds exactly
            pointerEvents: 'none',
          }}/>
      )}
    </motion.div>);
});
import { useEffect, useRef } from "react";
import type { RoomScene } from "./room3d";

/** 방의 3D 그림. three.js는 메인에서만 필요해 그릴 때 불러온다. 누르기와 이름은 위에 겹친 SVG가 맡는다 */
export default function RoomCanvas({
  onFail,
  ...room
}: RoomScene & { onFail: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const key = JSON.stringify(room); // 그림에 쓰는 값이 바뀔 때만 다시 그린다

  useEffect(() => {
    let live = true;
    let stop: (() => void) | undefined;
    import("./room3d")
      .then(({ showRoom }) => {
        if (live && ref.current) stop = showRoom(ref.current, JSON.parse(key));
      })
      .catch((e) => {
        console.error(e);
        if (live) onFail();
      });
    return () => {
      live = false;
      stop?.();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- onFail은 매번 새로 만들어진다
  }, [key]);

  return <div ref={ref} aria-hidden className="absolute inset-0 p-4" />;
}

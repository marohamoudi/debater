import React from "react";
import { Composition, registerRoot } from "remotion";
import { YalaPlayDemo } from "./YalaPlayDemo";

const RemotionRoot: React.FC = () => {
  return (
    <>
      <Composition
        id="YalaPlayDemo"
        component={YalaPlayDemo}
        durationInFrames={600}
        fps={30}
        width={1080}
        height={1920}
        defaultProps={{}}
      />
    </>
  );
};

registerRoot(RemotionRoot);

import React from "react";
import { useBelgeOnizlemeScreen } from "./index.hooks";
import { BalloonView, InlineView } from "./views";

export function BelgeOnizlemeScreen(): React.JSX.Element | null {
  const {
    isBalloon,
    activeTab,
    urlDocId,
    urlDosyaId,
    urlSource,
    urlVersion,
    expandFromBalloon,
    handleClose,
    handleSwitchTab,
    handleCloseInnerTab,
  } = useBelgeOnizlemeScreen();

  // Yüzen balon modundaysa, iki host'un aynı anda render edilmesini engelle
  if (isBalloon) {
    return (
      <BalloonView
        documentLabel={activeTab?.documentTitle || activeTab?.documentId}
        onExpand={expandFromBalloon}
      />
    );
  }

  return (
    <InlineView
      urlDocId={urlDocId}
      urlDosyaId={urlDosyaId}
      urlSource={urlSource}
      urlVersion={urlVersion}
      onClose={handleClose}
      onSwitchTab={handleSwitchTab}
      onCloseTab={handleCloseInnerTab}
    />
  );
}

export default BelgeOnizlemeScreen;

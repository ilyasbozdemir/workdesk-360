import React from 'react'
import { WindowControls as SharedWindowControls } from '@worksuite-360/ui'
import { useWindowControls } from '../../../hooks/useWindowControls'

export const WindowControls = React.memo(function WindowControls(): React.JSX.Element {
  const { minimize, maximize, close } = useWindowControls()

  return (
    <SharedWindowControls
      onMinimize={minimize}
      onMaximize={maximize}
      onClose={close}
    />
  )
})

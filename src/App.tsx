import { useGame } from './state/store';
import { StoryScreen } from './screens/Story';
import { Hub, TimelineScreen } from './screens/Hub';
import { Design, MemoryBoard, Wardrobe } from './screens/Wardrobe';
import { MemCard, MemoryViewer, PullOverlay } from './screens/Pull';
import { Confirm, Crash, Dev, EndCard, PurchaseConfirm, Store, Title } from './screens/Meta';
import { StabPop, Toasts } from './components/Bits';
import { AvatarScreen } from './screens/Avatar';
import { Runs } from './screens/Runs';

export default function App() {
  const screen = useGame((s) => s.screen);
  const avatarEdit = useGame((s) => s.avatarEdit);
  return (
    <div className="frame">
      {screen === 'title' && <Title />}
      {screen === 'runs' && <Runs />}
      {screen === 'story' && <StoryScreen />}
      {screen === 'hub' && <Hub />}
      {screen === 'timeline' && <TimelineScreen />}
      {screen === 'wardrobe' && <Wardrobe />}
      {screen === 'memories' && <MemoryBoard />}
      {screen === 'design' && <Design />}
      {screen === 'end' && <EndCard />}
      {avatarEdit && <AvatarScreen edit />}
      <PullOverlay />
      <MemCard />
      <MemoryViewer />
      <Store />
      <PurchaseConfirm />
      <Confirm />
      <Crash />
      <Dev />
      <StabPop />
      <Toasts />
    </div>
  );
}

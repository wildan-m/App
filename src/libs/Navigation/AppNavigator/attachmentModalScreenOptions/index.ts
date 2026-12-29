import {InternalPlatformAnimations} from '@libs/Navigation/PlatformStackNavigation/navigationOptions/animation';
import Presentation from '@libs/Navigation/PlatformStackNavigation/navigationOptions/presentation';
import type {PlatformStackNavigationOptions} from '@libs/Navigation/PlatformStackNavigation/types';

const attachmentModalScreenOptions: PlatformStackNavigationOptions = {
    headerShown: false,
    presentation: Presentation.TRANSPARENT_MODAL,
    // The attachment viewer renders directly in the screen, so the screen transition is the viewer's own show/hide animation.
    animation: InternalPlatformAnimations.FADE,
};

export default attachmentModalScreenOptions;

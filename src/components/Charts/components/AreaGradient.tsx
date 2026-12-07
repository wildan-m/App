import CONST from '@src/CONST';

import type {PointsArray} from 'victory-native';

import React from 'react';
import {LinearGradient, Path, vec} from 'react-native-skia';
import {useAnimatedPath, useAreaPath} from 'victory-native';

type AreaGradientProps = {
    /** Data points that define the area to fill */
    points: PointsArray;

    /** Baseline y-coordinate where the gradient fades to its faint end (typically the chart's bottom) */
    baselineY: number;

    /** Hex color string used as the base for the gradient fill */
    color: string;

    /** Tweens the area to its new shape when the points change while the chart stays on screen */
    shouldAnimateDataChanges?: boolean;
};

function AreaGradient({points, baselineY, color, shouldAnimateDataChanges = false}: AreaGradientProps) {
    const {path} = useAreaPath(points, baselineY, {curveType: 'linear'});
    // A zero duration keeps the un-animated redraw-in-place behavior
    const animatedPath = useAnimatedPath(path, {type: 'timing', duration: shouldAnimateDataChanges ? CONST.INSIGHTS.PUSHED_UPDATE_ANIMATION.GRAPH_DURATION : 0});

    const topY = Math.min(baselineY, ...points.flatMap((p) => (typeof p.y === 'number' ? [p.y] : [])));

    return (
        <Path
            path={animatedPath}
            // eslint-disable-next-line react/style-prop-object -- this is a valid Skia style prop value
            style="fill"
        >
            <LinearGradient
                start={vec(0, baselineY)}
                end={vec(0, topY)}
                colors={[`${color}05`, `${color}33`]}
            />
        </Path>
    );
}

export default AreaGradient;

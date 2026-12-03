/** Loading skeleton of the Summary section's content */
import SkeletonTextLine from '@components/Skeletons/SkeletonTextLine';

import useThemeStyles from '@hooks/useThemeStyles';

import {lineHeightScale} from '@styles/typography';

import React from 'react';
import {View} from 'react-native';

const LABEL_WIDTH = 80;
const SPEND_WIDTH = 160;
const CHANGE_WIDTH = 240;
const VALUE_WIDTH = 96;

function InsightsSummarySkeleton() {
    const styles = useThemeStyles();

    const renderTile = () => (
        <View style={[styles.flex1, styles.gap1]}>
            <SkeletonTextLine
                lineHeight={lineHeightScale.label}
                barWidth={LABEL_WIDTH}
            />
            <SkeletonTextLine
                lineHeight={lineHeightScale.text}
                barWidth={VALUE_WIDTH}
            />
        </View>
    );

    return (
        <>
            <View style={[styles.p4, styles.gap2, styles.borderBottom]}>
                <View style={styles.gap1}>
                    <SkeletonTextLine
                        lineHeight={lineHeightScale.label}
                        barWidth={LABEL_WIDTH}
                    />
                    <SkeletonTextLine
                        lineHeight={lineHeightScale.h1}
                        barWidth={SPEND_WIDTH}
                    />
                </View>
                <SkeletonTextLine
                    lineHeight={lineHeightScale.text}
                    barWidth={CHANGE_WIDTH}
                />
            </View>
            <View style={[styles.flexRow, styles.gap5, styles.p4, styles.borderBottom]}>
                {renderTile()}
                {renderTile()}
            </View>
            <View style={[styles.flexRow, styles.p4]}>{renderTile()}</View>
        </>
    );
}

export default InsightsSummarySkeleton;

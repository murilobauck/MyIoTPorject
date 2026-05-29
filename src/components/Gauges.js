import React, { useEffect, useRef } from 'react';
import { StyleSheet, View, Text, Animated, Easing } from 'react-native';

const CIRCLE_RADIUS = 60;
const STROKE_WIDTH = 10;

function ProgressCircle({ value, max = 100, activeColor, inactiveColor, unit }) {
  const animatedValue = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.timing(animatedValue, {
      toValue: value,
      duration: 800,
      easing: Easing.out(Easing.ease),
      useNativeDriver: false,
    }).start();
  }, [value]);

  const percentage = animatedValue.interpolate({
    inputRange: [0, max],
    outputRange: [0, 100],
    extrapolate: 'clamp',
  });

  // Calculate rotations for the half-circles
  const rightRotate = percentage.interpolate({
    inputRange: [0, 50, 100],
    outputRange: ['-135deg', '45deg', '45deg'],
    extrapolate: 'clamp',
  });

  const leftRotate = percentage.interpolate({
    inputRange: [0, 50, 100],
    outputRange: ['-135deg', '-135deg', '45deg'],
    extrapolate: 'clamp',
  });

  const diameter = CIRCLE_RADIUS * 2;

  return (
    <View style={[styles.circleContainer, { width: diameter, height: diameter }]}>
      {/* Background Circle */}
      <View style={[styles.backgroundCircle, { 
        width: diameter, 
        height: diameter, 
        borderRadius: CIRCLE_RADIUS, 
        borderWidth: STROKE_WIDTH, 
        borderColor: inactiveColor 
      }]} />

      {/* Right Half Container (displays 0% - 50%) */}
      <View style={[styles.halfCircleContainer, { width: CIRCLE_RADIUS, height: diameter, right: 0 }]}>
        <Animated.View style={[styles.halfCircle, {
          width: diameter,
          height: diameter,
          borderRadius: CIRCLE_RADIUS,
          borderWidth: STROKE_WIDTH,
          borderColor: 'transparent',
          borderTopColor: activeColor,
          borderRightColor: activeColor,
          position: 'absolute',
          right: 0,
          transform: [{ rotate: rightRotate }],
        }]} />
      </View>

      {/* Left Half Container (displays 50% - 100%) */}
      <View style={[styles.halfCircleContainer, { width: CIRCLE_RADIUS, height: diameter, left: 0 }]}>
        <Animated.View style={[styles.halfCircle, {
          width: diameter,
          height: diameter,
          borderRadius: CIRCLE_RADIUS,
          borderWidth: STROKE_WIDTH,
          borderColor: 'transparent',
          borderBottomColor: activeColor,
          borderLeftColor: activeColor,
          position: 'absolute',
          left: 0,
          transform: [{ rotate: leftRotate }],
        }]} />
      </View>

      {/* Inner Mask Card */}
      <View style={[styles.innerCircle, {
        width: diameter - STROKE_WIDTH * 2 + 1,
        height: diameter - STROKE_WIDTH * 2 + 1,
        borderRadius: CIRCLE_RADIUS - STROKE_WIDTH,
      }]}>
        <Text style={styles.valueText}>{value.toFixed(1)}</Text>
        <Text style={styles.unitText}>{unit}</Text>
      </View>
    </View>
  );
}

export default function Gauges({ temp, hum }) {
  return (
    <View style={styles.row}>
      <View style={styles.gaugeBox}>
        <ProgressCircle
          value={temp}
          max={50}
          activeColor={'#E74C3C'}
          inactiveColor={'#2C3E50'}
          unit={'°C'}
        />
        <Text style={styles.label}>Temperatura</Text>
      </View>

      <View style={styles.gaugeBox}>
        <ProgressCircle
          value={hum}
          max={100}
          activeColor={'#3498DB'}
          inactiveColor={'#2C3E50'}
          unit={'%'}
        />
        <Text style={styles.label}>Umidade</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { 
    flexDirection: 'row', 
    justifyContent: 'space-between',
    width: '100%',
    marginTop: 10,
  },
  gaugeBox: { 
    backgroundColor: '#1E1E1E', 
    padding: 20,
    borderRadius: 24, 
    alignItems: 'center', 
    width: '48%',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 5,
    elevation: 8,
  },
  label: { 
    color: '#AAA', 
    marginTop: 15,
    fontSize: 14,
    fontWeight: '600',
    letterSpacing: 0.5,
  },
  circleContainer: {
    justifyContent: 'center',
    alignItems: 'center',
    position: 'relative',
  },
  backgroundCircle: {
    position: 'absolute',
  },
  halfCircleContainer: {
    position: 'absolute',
    overflow: 'hidden',
    top: 0,
    bottom: 0,
  },
  halfCircle: {
    // The core of clipping is positioning this absolute relative to container
  },
  innerCircle: {
    position: 'absolute',
    backgroundColor: '#1E1E1E',
    justifyContent: 'center',
    alignItems: 'center',
  },
  valueText: {
    color: '#FFF',
    fontSize: 20,
    fontWeight: 'bold',
  },
  unitText: {
    color: '#888',
    fontSize: 12,
    marginTop: 2,
    fontWeight: '600',
  },
});

import React, { useState, useEffect } from 'react';
import { StyleSheet, View, Text, ScrollView } from 'react-native';
import MQTTService from './src/services/mqttService';
import StatusModal from './src/components/StatusModal';
import LightControl from './src/components/LightControl';
import Gauges from './src/components/Gauges';
import DataService from './src/services/dataService';
import HistoryView from './src/components/HistoryView';
import AnalyticsChart from './src/components/AnalyticsChart';

const mqtt = new MQTTService();

export default function App() {
  const [isConnected, setIsConnected] = useState(false);
  const [showError, setShowError] = useState(false);
  const [isLightOn, setIsLightOn] = useState(false);
  const [temp, setTemp] = useState(0);
  const [hum, setHum] = useState(0);
  const [history, setHistory] = useState([]);

  const mqttConfig = {
    host: process.env.EXPO_PUBLIC_MQTT_HOST,
    port: parseInt(process.env.EXPO_PUBLIC_MQTT_PORT),
    path: process.env.EXPO_PUBLIC_MQTT_PATH || '/mqtt',
    user: process.env.EXPO_PUBLIC_MQTT_USER,
    pass: process.env.EXPO_PUBLIC_MQTT_PASS,
    clientId: 'RN_App_' + Math.random(),
  };

  useEffect(() => {
    // Load initial history
    DataService.getHistory().then((initialHistory) => {
      setHistory(initialHistory);

      // Encontra a última temperatura no histórico
      const lastTemp = initialHistory.find(item => item.type === 'temp');
      if (lastTemp !== undefined) setTemp(lastTemp.value);

      // Encontra a última umidade no histórico
      const lastHum = initialHistory.find(item => item.type === 'hum');
      if (lastHum !== undefined) setHum(lastHum.value);

      // Encontra o último estado da luz no histórico
      const lastLight = initialHistory.find(item => item.type === 'light');
      if (lastLight !== undefined) setIsLightOn(lastLight.value === 1);
    });
    startConnection();
  }, []);

  const startConnection = () => {
    setShowError(false);
    mqtt.connect(
      mqttConfig,
      (topic, message) => {
        if (topic === 'casa/temp') {
          const val = parseFloat(message);
          setTemp(val);
          DataService.addReading('temp', val).then(setHistory);
        }
        if (topic === 'casa/umid') {
          const val = parseFloat(message);
          setHum(val);
          DataService.addReading('hum', val).then(setHistory);
        }
        if (topic === 'casa/luz') {
          const isOn = message === "1";
          setIsLightOn(isOn);
          DataService.addReading('light', isOn ? 1 : 0).then(setHistory);
        }
      },
      () => {
        setIsConnected(true);
        mqtt.subscribe('casa/temp');
        mqtt.subscribe('casa/umid');
        mqtt.subscribe('casa/luz');
      },
      (err) => {
        setIsConnected(false);
        setShowError(true);
      }
    );
  };

  const toggleLight = () => {
    const newState = isLightOn ? "0" : "1";
    mqtt.publish('casa/luz', newState);
  };

  const handleClearHistory = () => {
    DataService.clearHistory().then(setHistory);
  };

  return (
    <ScrollView 
      style={styles.container} 
      contentContainerStyle={styles.scrollContent}
      showsVerticalScrollIndicator={false}
    >
      <Text style={styles.header}>Smart Home IoT</Text>

      <LightControl isLightOn={isLightOn} onToggle={toggleLight} />

      <Gauges temp={temp} hum={hum} />

      <AnalyticsChart history={history} />

      <HistoryView history={history} onClear={handleClearHistory} />

      {/* Componente de Status de Conexão */}
      <StatusModal
        visible={showError}
        onRetry={startConnection}
        onLater={() => setShowError(false)}
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#121212',
  },
  scrollContent: {
    padding: 20,
    alignItems: 'center',
    paddingBottom: 40,
  },
  header: {
    color: '#FFF',
    fontSize: 24,
    fontWeight: 'bold',
    marginTop: 40,
    marginBottom: 20,
  },
});

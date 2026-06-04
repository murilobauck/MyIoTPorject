import React, { useState, useEffect } from 'react';
import { StyleSheet, View, Text, TouchableOpacity, TextInput, ActivityIndicator } from 'react-native';
import { MaterialCommunityIcons as Icon } from '@expo/vector-icons';
import DataService from '../services/dataService';

const PREDEFINED_FILTERS = [
  { id: '7', label: '7d' },
  { id: '30', label: '30d' },
  { id: '60', label: '60d' },
  { id: '90', label: '90d' },
  { id: 'custom', label: 'Personalizado' },
];

const METRIC_CONFIG = {
  temp: { label: 'Temperatura', color: '#E74C3C', icon: 'thermometer' },
  hum: { label: 'Umidade', color: '#3498DB', icon: 'water-percent' },
  light: { label: 'Luz Acesa', color: '#F1C40F', icon: 'lightbulb-outline' },
};

const formatDateToString = (date) => {
  const day = String(date.getDate()).padStart(2, '0');
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const year = date.getFullYear();
  return `${day}/${month}/${year}`;
};

const parseDateString = (str) => {
  const parts = str.split('/');
  if (parts.length !== 3) return null;
  const day = parseInt(parts[0], 10);
  const month = parseInt(parts[1], 10) - 1;
  const year = parseInt(parts[2], 10);
  if (isNaN(day) || isNaN(month) || isNaN(year)) return null;

  const date = new Date(year, month, day);
  if (date.getFullYear() !== year || date.getMonth() !== month || date.getDate() !== day) {
    return null;
  }
  return date;
};

const getRangeFromDays = (days) => {
  const end = new Date();
  const start = new Date();
  start.setDate(end.getDate() - parseInt(days, 10) + 1);
  start.setHours(0, 0, 0, 0);
  end.setHours(23, 59, 59, 999);
  return { start, end };
};

export default function AnalyticsChart({ history }) {
  const [selectedFilter, setSelectedFilter] = useState('7');
  const [activeMetrics, setActiveMetrics] = useState({ temp: true, hum: true, light: true });
  
  // Date states
  const [dateRange, setDateRange] = useState(() => getRangeFromDays('7'));
  const [startDateInput, setStartDateInput] = useState('');
  const [endDateInput, setEndDateInput] = useState('');
  
  // Analytics data states
  const [loading, setLoading] = useState(false);
  const [chartData, setChartData] = useState([]);
  const [error, setError] = useState('');

  // Fetch data when date range changes, or when global history updates (new reading received)
  useEffect(() => {
    loadData(dateRange.start, dateRange.end);
  }, [dateRange.start, dateRange.end, history]);

  const loadData = async (start, end) => {
    setLoading(true);
    setError('');
    try {
      const rawData = await DataService.getHistoryRange(start, end);
      const processed = DataService.processAnalytics(rawData, start, end);
      setChartData(processed);
    } catch (err) {
      setError('Erro ao carregar dados de telemetria.');
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleFilterChange = (filterId) => {
    setSelectedFilter(filterId);
    if (filterId !== 'custom') {
      const range = getRangeFromDays(filterId);
      setDateRange(range);
      setError('');
    } else {
      setStartDateInput(formatDateToString(dateRange.start));
      setEndDateInput(formatDateToString(dateRange.end));
    }
  };

  const handleDateInputChange = (text, setter) => {
    let cleaned = text.replace(/\D/g, '');
    if (cleaned.length > 8) cleaned = cleaned.slice(0, 8);

    let formatted = cleaned;
    if (cleaned.length > 4) {
      formatted = `${cleaned.slice(0, 2)}/${cleaned.slice(2, 4)}/${cleaned.slice(4)}`;
    } else if (cleaned.length > 2) {
      formatted = `${cleaned.slice(0, 2)}/${cleaned.slice(2)}`;
    }
    setter(formatted);
  };

  const applyCustomRange = () => {
    const start = parseDateString(startDateInput);
    const end = parseDateString(endDateInput);

    if (!start || !end) {
      setError('Formato de data inválido. Use DD/MM/AAAA.');
      return;
    }
    if (start > end) {
      setError('A data inicial não pode ser maior que a final.');
      return;
    }

    setError('');
    // Normalize times
    start.setHours(0, 0, 0, 0);
    end.setHours(23, 59, 59, 999);
    setDateRange({ start, end });
  };

  const toggleMetric = (key) => {
    setActiveMetrics(prev => {
      const next = { ...prev, [key]: !prev[key] };
      // Ensure at least one metric is active
      const hasActive = Object.values(next).some(val => val);
      return hasActive ? next : prev;
    });
  };

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Gráfico Comparativo</Text>

      {/* Date Period Filters */}
      <View style={styles.filterRow}>
        {PREDEFINED_FILTERS.map(filter => {
          const isActive = selectedFilter === filter.id;
          return (
            <TouchableOpacity
              key={filter.id}
              style={[styles.filterBtn, isActive && styles.activeFilterBtn]}
              onPress={() => handleFilterChange(filter.id)}
              activeOpacity={0.7}
            >
              <Text style={[styles.filterBtnText, isActive && styles.activeFilterBtnText]}>
                {filter.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {/* Custom Date Range Inputs */}
      {selectedFilter === 'custom' && (
        <View style={styles.customRangeContainer}>
          <View style={styles.inputRow}>
            <View style={styles.inputCol}>
              <Text style={styles.inputLabel}>De:</Text>
              <TextInput
                style={styles.dateInput}
                value={startDateInput}
                onChangeText={(t) => handleDateInputChange(t, setStartDateInput)}
                placeholder="DD/MM/AAAA"
                placeholderTextColor="#666"
                keyboardType="numeric"
              />
            </View>
            <View style={styles.inputCol}>
              <Text style={styles.inputLabel}>Até:</Text>
              <TextInput
                style={styles.dateInput}
                value={endDateInput}
                onChangeText={(t) => handleDateInputChange(t, setEndDateInput)}
                placeholder="DD/MM/AAAA"
                placeholderTextColor="#666"
                keyboardType="numeric"
              />
            </View>
          </View>
          <TouchableOpacity 
            style={styles.applyBtn} 
            onPress={applyCustomRange}
            activeOpacity={0.8}
          >
            <Text style={styles.applyBtnText}>Aplicar Período</Text>
          </TouchableOpacity>
        </View>
      )}

      {error ? <Text style={styles.errorText}>{error}</Text> : null}

      {/* Metric Selector Toggles */}
      <View style={styles.metricRow}>
        {Object.entries(METRIC_CONFIG).map(([key, config]) => {
          const isActive = activeMetrics[key];
          return (
            <TouchableOpacity
              key={key}
              style={[
                styles.metricToggleBtn,
                isActive && { borderColor: config.color, backgroundColor: config.color + '15' }
              ]}
              onPress={() => toggleMetric(key)}
              activeOpacity={0.8}
            >
              <Icon
                name={config.icon}
                size={14}
                color={isActive ? config.color : '#888'}
                style={styles.metricIcon}
              />
              <Text style={[styles.metricLabel, isActive && { color: '#FFF' }]}>
                {config.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {/* Chart Section Placeholder */}
      <View style={styles.chartArea}>
        {loading ? (
          <ActivityIndicator size="large" color="#FFF" />
        ) : (
          <View style={styles.placeholderChart}>
            <Text style={styles.placeholderText}>
              Gráfico será inserido aqui ({chartData.length} dias de dados carregados)
            </Text>
          </View>
        )}
      </View>

      {/* Stats Summary Section Placeholder */}
      <View style={styles.summaryArea}>
        <Text style={styles.placeholderText}>Estatísticas de crescimento/queda</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: '#1E1E1E',
    borderRadius: 24,
    width: '100%',
    padding: 20,
    marginTop: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 5,
    elevation: 8,
  },
  title: {
    color: '#FFF',
    fontSize: 16,
    fontWeight: 'bold',
    marginBottom: 15,
  },
  filterRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 15,
  },
  filterBtn: {
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: 12,
    backgroundColor: '#2A2A2A',
    borderWidth: 1,
    borderColor: '#333',
    alignItems: 'center',
    justifyContent: 'center',
  },
  activeFilterBtn: {
    backgroundColor: '#FFF',
    borderColor: '#FFF',
  },
  filterBtnText: {
    color: '#888',
    fontSize: 12,
    fontWeight: '600',
  },
  activeFilterBtnText: {
    color: '#121212',
  },
  customRangeContainer: {
    backgroundColor: '#171717',
    padding: 12,
    borderRadius: 16,
    marginBottom: 15,
    borderWidth: 1,
    borderColor: '#2A2A2A',
  },
  inputRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  inputCol: {
    width: '47%',
  },
  inputLabel: {
    color: '#AAA',
    fontSize: 11,
    marginBottom: 4,
    fontWeight: '500',
  },
  dateInput: {
    backgroundColor: '#2A2A2A',
    borderRadius: 8,
    paddingVertical: 6,
    paddingHorizontal: 10,
    color: '#FFF',
    fontSize: 13,
    borderWidth: 1,
    borderColor: '#333',
  },
  applyBtn: {
    backgroundColor: '#3498DB',
    borderRadius: 10,
    paddingVertical: 8,
    alignItems: 'center',
  },
  applyBtnText: {
    color: '#FFF',
    fontSize: 12,
    fontWeight: 'bold',
  },
  errorText: {
    color: '#E74C3C',
    fontSize: 11,
    marginBottom: 15,
    textAlign: 'center',
  },
  metricRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 20,
  },
  metricToggleBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#2A2A2A',
    paddingVertical: 6,
    paddingHorizontal: 8,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#333',
    flex: 1,
    marginHorizontal: 3,
    justifyContent: 'center',
  },
  metricIcon: {
    marginRight: 4,
  },
  metricLabel: {
    color: '#888',
    fontSize: 11,
    fontWeight: '600',
  },
  chartArea: {
    height: 180,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#171717',
    borderRadius: 16,
    marginBottom: 15,
    borderWidth: 1,
    borderColor: '#222',
  },
  placeholderChart: {
    padding: 10,
  },
  placeholderText: {
    color: '#555',
    fontSize: 12,
    textAlign: 'center',
  },
  summaryArea: {
    paddingVertical: 10,
    borderTopWidth: 1,
    borderTopColor: '#222',
  },
});

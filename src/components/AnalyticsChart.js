import React, { useState, useEffect } from 'react';
import { StyleSheet, View, Text, ScrollView, TouchableOpacity, TextInput, ActivityIndicator } from 'react-native';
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

const getTempHeight = (val) => {
  if (val === null || val === undefined) return 0;
  const clamped = Math.max(0, Math.min(50, val));
  return (clamped / 50) * 100;
};

const getHumHeight = (val) => {
  if (val === null || val === undefined) return 0;
  const clamped = Math.max(0, Math.min(100, val));
  return (clamped / 100) * 100;
};

const getLightHeight = (ms) => {
  if (!ms) return 0;
  const maxMs = 24 * 60 * 60 * 1000; // 24 hours
  const clamped = Math.max(0, Math.min(maxMs, ms));
  return (clamped / maxMs) * 100;
};

const formatDuration = (ms) => {
  const totalMinutes = Math.round(ms / (60 * 1000));
  const hours = Math.floor(totalMinutes / 60);
  const mins = totalMinutes % 60;
  
  if (hours > 0 && mins > 0) {
    return `${hours}h${mins}min`;
  } else if (hours > 0) {
    return `${hours}h`;
  } else {
    return `${mins}min`;
  }
};

const formatValueDiff = (type, firstVal, lastVal) => {
  if (firstVal === null || lastVal === null || firstVal === undefined || lastVal === undefined) {
    return null;
  }

  if (type === 'light') {
    const initialMs = firstVal;
    const finalMs = lastVal;
    
    if (initialMs === 0 && finalMs === 0) {
      return 'uso de luz estável (0min)';
    }
    
    const diffMs = finalMs - initialMs;
    const absDiffMs = Math.abs(diffMs);
    const diffText = formatDuration(absDiffMs);
    
    if (initialMs === 0) {
      return `aumento de 100.00% no uso de luz (${diffText})`;
    }
    
    const pct = (diffMs / initialMs) * 100;
    const pctText = Math.abs(pct).toFixed(2);
    
    if (diffMs > 0) {
      return `aumento de ${pctText}% no uso de luz (${diffText})`;
    } else if (diffMs < 0) {
      return `queda de ${pctText}% no uso de luz (${diffText})`;
    } else {
      return `uso de luz estável (${diffText})`;
    }
  } else if (type === 'temp') {
    const initial = firstVal;
    const final = lastVal;
    
    if (initial === 0 && final === 0) {
      return 'temperatura estável (0°C)';
    }
    
    const diff = final - initial;
    const absDiff = Math.abs(diff).toFixed(1);
    
    if (initial === 0) {
      return `aumento de 100.00% na temperatura (${absDiff}°C)`;
    }
    
    const pct = (diff / initial) * 100;
    const pctText = Math.abs(pct).toFixed(2);
    
    if (diff > 0) {
      return `aumento de ${pctText}% na temperatura (${absDiff}°C)`;
    } else if (diff < 0) {
      return `queda de ${pctText}% na temperatura (${absDiff}°C)`;
    } else {
      return `temperatura estável (0°C)`;
    }
  } else if (type === 'hum') {
    const initial = firstVal;
    const final = lastVal;
    
    if (initial === 0 && final === 0) {
      return 'umidade estável';
    }
    
    const diff = final - initial;
    
    if (initial === 0) {
      return `aumento de 100.00%`;
    }
    
    const pct = (diff / initial) * 100;
    const pctText = Math.abs(pct).toFixed(2);
    
    if (diff > 0) {
      return `aumento de ${pctText}%`;
    } else if (diff < 0) {
      return `queda de ${pctText}%`;
    } else {
      return `umidade estável`;
    }
  }
  return null;
};

const getMetricComparisonText = (type, data) => {
  if (!data || data.length < 2) return 'Dados insuficientes para comparação';

  const validData = data.filter(d => {
    if (type === 'temp') return d.temp !== null;
    if (type === 'hum') return d.hum !== null;
    return d.lightMs !== null && d.lightMs !== undefined;
  });

  if (validData.length < 2) {
    return 'Dados insuficientes no período para comparação';
  }

  const N = validData.length;
  const halfIndex = Math.floor(N / 2);

  const firstHalf = validData.slice(0, halfIndex);
  const secondHalf = validData.slice(halfIndex);

  if (firstHalf.length === 0 || secondHalf.length === 0) {
    return 'Dados insuficientes para divisão de período';
  }

  let firstVal, lastVal;

  if (type === 'temp') {
    const firstSum = firstHalf.reduce((sum, item) => sum + item.temp, 0);
    const secondSum = secondHalf.reduce((sum, item) => sum + item.temp, 0);
    firstVal = firstSum / firstHalf.length;
    lastVal = secondSum / secondHalf.length;
  } else if (type === 'hum') {
    const firstSum = firstHalf.reduce((sum, item) => sum + item.hum, 0);
    const secondSum = secondHalf.reduce((sum, item) => sum + item.hum, 0);
    firstVal = firstSum / firstHalf.length;
    lastVal = secondSum / secondHalf.length;
  } else {
    const firstSum = firstHalf.reduce((sum, item) => sum + item.lightMs, 0);
    const secondSum = secondHalf.reduce((sum, item) => sum + item.lightMs, 0);
    firstVal = firstSum / firstHalf.length;
    lastVal = secondSum / secondHalf.length;
  }

  return formatValueDiff(type, firstVal, lastVal);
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

      {/* Chart Section */}
      <View style={styles.chartArea}>
        {loading ? (
          <ActivityIndicator size="large" color="#FFF" />
        ) : chartData.length === 0 ? (
          <View style={styles.placeholderChart}>
            <Icon name="chart-bar" size={30} color="#444" style={{ marginBottom: 5 }} />
            <Text style={styles.placeholderText}>
              Nenhum dado encontrado para o período.
            </Text>
          </View>
        ) : (
          <View style={styles.chartWrapper}>
            {/* Grid background lines */}
            <View style={styles.gridLinesContainer}>
              <View style={[styles.gridLine, { bottom: '25%' }]} />
              <View style={[styles.gridLine, { bottom: '50%' }]} />
              <View style={[styles.gridLine, { bottom: '75%' }]} />
              <View style={[styles.gridLine, { bottom: '100%', borderStyle: 'solid' }]} />
            </View>

            {/* Scrollable Columns */}
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={true}
              contentContainerStyle={styles.scrollChartContent}
            >
              {chartData.map((item, index) => {
                const tempHeight = getTempHeight(item.temp);
                const humHeight = getHumHeight(item.hum);
                const lightHeight = getLightHeight(item.lightMs);

                // Show only active bars
                const showTemp = activeMetrics.temp && item.temp !== null;
                const showHum = activeMetrics.hum && item.hum !== null;
                const showLight = activeMetrics.light && item.lightMs > 0;

                return (
                  <View key={item.date || index} style={styles.chartColumn}>
                    <View style={styles.barsContainer}>
                      {showTemp && (
                        <View 
                          style={[
                            styles.bar, 
                            { 
                              height: `${tempHeight}%`, 
                              backgroundColor: METRIC_CONFIG.temp.color 
                            }
                          ]} 
                        />
                      )}
                      {showHum && (
                        <View 
                          style={[
                            styles.bar, 
                            { 
                              height: `${humHeight}%`, 
                              backgroundColor: METRIC_CONFIG.hum.color 
                            }
                          ]} 
                        />
                      )}
                      {showLight && (
                        <View 
                          style={[
                            styles.bar, 
                            { 
                              height: `${lightHeight}%`, 
                              backgroundColor: METRIC_CONFIG.light.color 
                            }
                          ]} 
                        />
                      )}
                      
                      {!showTemp && !showHum && !showLight && (
                        <View style={styles.emptyDot} />
                      )}
                    </View>
                    <Text style={styles.columnLabel}>{item.label}</Text>
                  </View>
                );
              })}
            </ScrollView>
          </View>
        )}
      </View>

      {/* Stats Summary Section */}
      <View style={styles.summaryArea}>
        {chartData.length < 2 ? (
          <Text style={styles.placeholderText}>Dados insuficientes para calcular variação</Text>
        ) : (
          <View style={styles.summaryList}>
            {activeMetrics.temp && (
              <View style={styles.summaryItem}>
                <Icon name={METRIC_CONFIG.temp.icon} size={16} color={METRIC_CONFIG.temp.color} style={styles.summaryIcon} />
                <Text style={styles.summaryText}>
                  {getMetricComparisonText('temp', chartData)}
                </Text>
              </View>
            )}
            {activeMetrics.hum && (
              <View style={styles.summaryItem}>
                <Icon name={METRIC_CONFIG.hum.icon} size={16} color={METRIC_CONFIG.hum.color} style={styles.summaryIcon} />
                <Text style={styles.summaryText}>
                  {getMetricComparisonText('hum', chartData)}
                </Text>
              </View>
            )}
            {activeMetrics.light && (
              <View style={styles.summaryItem}>
                <Icon name={METRIC_CONFIG.light.icon} size={16} color={METRIC_CONFIG.light.color} style={styles.summaryIcon} />
                <Text style={styles.summaryText}>
                  {getMetricComparisonText('light', chartData)}
                </Text>
              </View>
            )}
          </View>
        )}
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
    height: 200,
    justifyContent: 'center',
    alignItems: 'stretch',
    backgroundColor: '#171717',
    borderRadius: 16,
    marginBottom: 15,
    borderWidth: 1,
    borderColor: '#222',
    position: 'relative',
    overflow: 'hidden',
  },
  chartWrapper: {
    flex: 1,
    position: 'relative',
  },
  gridLinesContainer: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 15,
    bottom: 45,
  },
  gridLine: {
    position: 'absolute',
    left: 0,
    right: 0,
    borderBottomWidth: 1,
    borderColor: '#222',
    borderStyle: 'dashed',
  },
  scrollChartContent: {
    paddingHorizontal: 15,
    paddingTop: 15,
    paddingBottom: 5,
    alignItems: 'stretch',
  },
  chartColumn: {
    width: 50,
    alignItems: 'center',
    justifyContent: 'flex-end',
    height: '100%',
    marginHorizontal: 4,
  },
  barsContainer: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'center',
    width: '100%',
    height: 130,
    paddingBottom: 4,
  },
  bar: {
    width: 6,
    marginHorizontal: 1.5,
    borderTopLeftRadius: 3,
    borderTopRightRadius: 3,
    minHeight: 2,
  },
  emptyDot: {
    width: 4,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#333',
    alignSelf: 'center',
    marginBottom: 20,
  },
  columnLabel: {
    color: '#666',
    fontSize: 10,
    fontWeight: '600',
    marginTop: 6,
    height: 15,
  },
  placeholderChart: {
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
  },
  placeholderText: {
    color: '#555',
    fontSize: 12,
    textAlign: 'center',
  },
  summaryArea: {
    paddingTop: 15,
    borderTopWidth: 1,
    borderTopColor: '#222',
  },
  summaryList: {
    marginTop: 5,
  },
  summaryItem: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#171717',
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#222',
    marginBottom: 6,
  },
  summaryIcon: {
    marginRight: 8,
  },
  summaryText: {
    color: '#CCC',
    fontSize: 12,
    fontWeight: '500',
  },
});

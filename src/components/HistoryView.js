import React, { useState } from 'react';
import { StyleSheet, View, Text, FlatList, TouchableOpacity } from 'react-native';
import { MaterialCommunityIcons as Icon } from '@expo/vector-icons';

const FILTER_CATEGORIES = [
  { id: 'all', label: 'Todos', icon: 'filter-variant' },
  { id: 'temp', label: 'Temp.', icon: 'thermometer', color: '#E74C3C' },
  { id: 'hum', label: 'Umid.', icon: 'water-percent', color: '#3498DB' },
  { id: 'light', label: 'Luz', icon: 'lightbulb-outline', color: '#F1C40F' },
];

export default function HistoryView({ history, onClear }) {
  const [selectedFilter, setSelectedFilter] = useState('all');

  const filteredData = history.filter((item) => {
    if (selectedFilter === 'all') return true;
    return item.type === selectedFilter;
  });

  const formatTimestamp = (isoString) => {
    try {
      const date = new Date(isoString);
      const hours = String(date.getHours()).padStart(2, '0');
      const minutes = String(date.getMinutes()).padStart(2, '0');
      const seconds = String(date.getSeconds()).padStart(2, '0');
      const day = String(date.getDate()).padStart(2, '0');
      const month = String(date.getMonth() + 1).padStart(2, '0');
      return `${day}/${month} - ${hours}:${minutes}:${seconds}`;
    } catch {
      return '';
    }
  };

  const getLogDetails = (item) => {
    switch (item.type) {
      case 'temp':
        return {
          icon: 'thermometer',
          color: '#E74C3C',
          text: `Temperatura: ${item.value.toFixed(1)}°C`,
        };
      case 'hum':
        return {
          icon: 'water-percent',
          color: '#3498DB',
          text: `Umidade: ${item.value.toFixed(1)}%`,
        };
      case 'light':
        return {
          icon: item.value === 1 ? 'lightbulb-on' : 'lightbulb-outline',
          color: item.value === 1 ? '#F1C40F' : '#555',
          text: item.value === 1 ? 'Luz Ligada' : 'Luz Desligada',
        };
      default:
        return {
          icon: 'help-circle-outline',
          color: '#777',
          text: `Evento desconhecido: ${item.value}`,
        };
    }
  };

  const renderItem = ({ item }) => {
    const details = getLogDetails(item);
    return (
      <View style={styles.logCard}>
        <View style={[styles.iconBadge, { backgroundColor: details.color + '20' }]}>
          <Icon name={details.icon} size={20} color={details.color} />
        </View>
        <View style={styles.logTextContainer}>
          <Text style={styles.logText}>{details.text}</Text>
          <Text style={styles.logTime}>{formatTimestamp(item.timestamp)}</Text>
        </View>
      </View>
    );
  };

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>Histórico de Atividades</Text>
        {history.length > 0 && (
          <TouchableOpacity onPress={onClear} style={styles.clearBtn} activeOpacity={0.7}>
            <Text style={styles.clearText}>Limpar</Text>
          </TouchableOpacity>
        )}
      </View>

      {/* Filter Tabs */}
      <View style={styles.filterRow}>
        {FILTER_CATEGORIES.map((category) => {
          const isActive = selectedFilter === category.id;
          return (
            <TouchableOpacity
              key={category.id}
              style={[
                styles.filterChip,
                isActive && styles.activeFilterChip,
                isActive && category.color && { borderColor: category.color, backgroundColor: category.color + '15' }
              ]}
              onPress={() => setSelectedFilter(category.id)}
              activeOpacity={0.8}
            >
              <Icon 
                name={category.icon} 
                size={14} 
                color={isActive ? (category.color || '#FFF') : '#888'} 
                style={styles.filterIcon}
              />
              <Text style={[styles.filterLabel, isActive && styles.activeFilterLabel]}>
                {category.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {/* List */}
      {filteredData.length === 0 ? (
        <View style={styles.emptyContainer}>
          <Icon name="history" size={40} color="#333" />
          <Text style={styles.emptyText}>Nenhum registro encontrado</Text>
        </View>
      ) : (
        <FlatList
          data={filteredData}
          keyExtractor={(item) => item.id || item.timestamp}
          renderItem={renderItem}
          style={styles.list}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
          scrollEnabled={false} // Since this is inside a main scrollable screen, we disable nested scrolling
        />
      )}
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
    marginBottom: 30,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 5,
    elevation: 8,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 15,
  },
  title: {
    color: '#FFF',
    fontSize: 16,
    fontWeight: 'bold',
  },
  clearBtn: {
    paddingVertical: 4,
    paddingHorizontal: 8,
  },
  clearText: {
    color: '#E74C3C',
    fontSize: 12,
    fontWeight: '600',
  },
  filterRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 15,
  },
  filterChip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#2A2A2A',
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#333',
  },
  activeFilterChip: {
    borderColor: '#FFF',
    backgroundColor: '#333',
  },
  filterIcon: {
    marginRight: 4,
  },
  filterLabel: {
    color: '#888',
    fontSize: 12,
    fontWeight: '600',
  },
  activeFilterLabel: {
    color: '#FFF',
  },
  list: {
    width: '100%',
  },
  listContent: {
    paddingVertical: 5,
  },
  logCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#171717',
    padding: 12,
    borderRadius: 16,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: '#222',
  },
  iconBadge: {
    width: 36,
    height: 36,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  logTextContainer: {
    flex: 1,
  },
  logText: {
    color: '#EEE',
    fontSize: 14,
    fontWeight: '600',
  },
  logTime: {
    color: '#666',
    fontSize: 11,
    marginTop: 2,
  },
  emptyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 30,
  },
  emptyText: {
    color: '#555',
    fontSize: 13,
    marginTop: 8,
    fontWeight: '500',
  },
});

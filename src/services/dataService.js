import AsyncStorage from '@react-native-async-storage/async-storage';

const CACHE_KEY = 'MyIoTProject_history';
const MAX_LOCAL_ITEMS = 100;

const SUPABASE_URL = process.env.EXPO_PUBLIC_SUPABASE_URL;
const SUPABASE_ANON_KEY = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;

// Simple pure JS UUID generator
const generateUUID = () => {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
};

export default class DataService {
  /**
   * Fetch history from local cache first, then sync with Supabase
   */
  static async getHistory() {
    try {
      // 1. Get from AsyncStorage (Local First)
      const localData = await AsyncStorage.getItem(CACHE_KEY);
      let history = localData ? JSON.parse(localData) : [];

      // 2. Fetch fresh data from Supabase (Cloud Sync) in background
      if (SUPABASE_URL && SUPABASE_ANON_KEY) {
        this.syncWithCloud(history).catch(err => 
          console.log('Background sync failed (offline or network error):', err.message)
        );
      }

      return history;
    } catch (error) {
      console.error('Failed to load history:', error);
      return [];
    }
  }

  /**
   * background sync function
   */
  static async syncWithCloud(localHistory) {
    const url = `${SUPABASE_URL}/rest/v1/sensor_history?select=*&order=created_at.desc&limit=50`;
    const response = await fetch(url, {
      method: 'GET',
      headers: {
        'apikey': SUPABASE_ANON_KEY,
        'Authorization': `Bearer ${SUPABASE_ANON_KEY}`,
        'Content-Type': 'application/json',
      },
    });

    if (!response.ok) {
      throw new Error(`Supabase read error: ${response.statusText}`);
    }

    const cloudData = await response.json();

    // Map Cloud columns to Local structure
    const cloudHistory = cloudData.map(item => ({
      id: item.id,
      type: item.type,
      value: parseFloat(item.value),
      timestamp: item.created_at,
    }));

    // Merge logic: combine local and cloud, filter duplicates by id, order newest first
    const mergedMap = new Map();
    [...localHistory, ...cloudHistory].forEach(item => {
      mergedMap.set(item.id || item.timestamp, item);
    });

    const mergedHistory = Array.from(mergedMap.values())
      .sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp))
      .slice(0, MAX_LOCAL_ITEMS);

    await AsyncStorage.setItem(CACHE_KEY, JSON.stringify(mergedHistory));
  }

  /**
   * Save a new reading locally and push it to Supabase
   */
  static async addReading(type, value) {
    const newReading = {
      id: generateUUID(),
      type,
      value: parseFloat(value),
      timestamp: new Date().toISOString(),
    };

    try {
      // 1. Save Locally
      const localData = await AsyncStorage.getItem(CACHE_KEY);
      const history = localData ? JSON.parse(localData) : [];
      history.unshift(newReading);
      
      // Enforce max capacity
      const trimmedHistory = history.slice(0, MAX_LOCAL_ITEMS);
      await AsyncStorage.setItem(CACHE_KEY, JSON.stringify(trimmedHistory));

      // 2. Push to Supabase Cloud
      if (SUPABASE_URL && SUPABASE_ANON_KEY) {
        this.pushToCloud(newReading).catch(err => {
          console.log('Failed to upload reading to cloud (cached locally):', err.message);
        });
      }

      return trimmedHistory;
    } catch (error) {
      console.error('Failed to add reading:', error);
      return [];
    }
  }

  static async pushToCloud(reading) {
    const url = `${SUPABASE_URL}/rest/v1/sensor_history`;
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'apikey': SUPABASE_ANON_KEY,
        'Authorization': `Bearer ${SUPABASE_ANON_KEY}`,
        'Content-Type': 'application/json',
        'Prefer': 'return=minimal',
      },
      body: JSON.stringify({
        id: reading.id,
        created_at: reading.timestamp,
        type: reading.type,
        value: reading.value,
      }),
    });

    if (!response.ok) {
      throw new Error(`Supabase write error: ${response.statusText}`);
    }
  }

  /**
   * Clear all history logs
   */
  static async clearHistory() {
    try {
      await AsyncStorage.removeItem(CACHE_KEY);
      return [];
    } catch (error) {
      console.error('Failed to clear local history:', error);
      return [];
    }
  }
}

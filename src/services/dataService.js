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

  /**
   * Fetch history for a specific date range from Supabase (or local cache if offline)
   */
  static async getHistoryRange(startDate, endDate) {
    try {
      if (SUPABASE_URL && SUPABASE_ANON_KEY) {
        // Query Supabase with date filters, ordered oldest first for easier chronological processing
        const url = `${SUPABASE_URL}/rest/v1/sensor_history?select=*&created_at=gte.${startDate.toISOString()}&created_at=lte.${endDate.toISOString()}&order=created_at.asc`;
        const response = await fetch(url, {
          method: 'GET',
          headers: {
            'apikey': SUPABASE_ANON_KEY,
            'Authorization': `Bearer ${SUPABASE_ANON_KEY}`,
            'Content-Type': 'application/json',
          },
        });

        if (response.ok) {
          const cloudData = await response.json();
          return cloudData.map(item => ({
            id: item.id,
            type: item.type,
            value: parseFloat(item.value),
            timestamp: item.created_at,
          }));
        }
      }
    } catch (err) {
      console.log('Failed to fetch range from Supabase (offline?), falling back to local history:', err.message);
    }

    // Fallback: Read local cache and filter by date
    try {
      const localData = await AsyncStorage.getItem(CACHE_KEY);
      const history = localData ? JSON.parse(localData) : [];
      return history
        .filter(item => {
          const t = new Date(item.timestamp);
          return t >= startDate && t <= endDate;
        })
        .sort((a, b) => new Date(a.timestamp) - new Date(b.timestamp)); // Oldest first
    } catch (error) {
      console.error('Failed to filter local history by range:', error);
      return [];
    }
  }

  /**
   * Process raw history data to compile daily averages for temp/humidity and total light-on durations.
   */
  static processAnalytics(historyRange, startDate, endDate) {
    // 1. Generate chronological list of YYYY-MM-DD dates in the range
    const dates = [];
    let current = new Date(startDate);
    const end = new Date(endDate);
    
    // Normalize hours to avoid timezone shifts
    current.setHours(0, 0, 0, 0);
    end.setHours(23, 59, 59, 999);
    
    while (current <= end) {
      const year = current.getFullYear();
      const month = String(current.getMonth() + 1).padStart(2, '0');
      const day = String(current.getDate()).padStart(2, '0');
      dates.push(`${year}-${month}-${day}`);
      current.setDate(current.getDate() + 1);
    }

    // Initialize daily statistics container
    const dailyStats = {};
    dates.forEach(d => {
      dailyStats[d] = {
        tempSum: 0,
        tempCount: 0,
        humSum: 0,
        humCount: 0,
        lightDurationMs: 0,
      };
    });

    // 2. Process Temperature and Humidity readings
    historyRange.forEach(item => {
      const dateObj = new Date(item.timestamp);
      const year = dateObj.getFullYear();
      const month = String(dateObj.getMonth() + 1).padStart(2, '0');
      const day = String(dateObj.getDate()).padStart(2, '0');
      const dateStr = `${year}-${month}-${day}`;

      if (dailyStats[dateStr]) {
        if (item.type === 'temp') {
          dailyStats[dateStr].tempSum += item.value;
          dailyStats[dateStr].tempCount += 1;
        } else if (item.type === 'hum') {
          dailyStats[dateStr].humSum += item.value;
          dailyStats[dateStr].humCount += 1;
        }
      }
    });

    // 3. Process Light Sessions chronologically
    const lightEvents = historyRange
      .filter(item => item.type === 'light')
      .sort((a, b) => new Date(a.timestamp) - new Date(b.timestamp));

    let lastOnTime = null;

    lightEvents.forEach(item => {
      const timestamp = new Date(item.timestamp);
      if (item.value === 1) {
        lastOnTime = timestamp;
      } else if (item.value === 0) {
        if (lastOnTime) {
          const duration = timestamp - lastOnTime;
          const year = lastOnTime.getFullYear();
          const month = String(lastOnTime.getMonth() + 1).padStart(2, '0');
          const day = String(lastOnTime.getDate()).padStart(2, '0');
          const dateStr = `${year}-${month}-${day}`;

          if (dailyStats[dateStr]) {
            dailyStats[dateStr].lightDurationMs += duration;
          }
          lastOnTime = null;
        }
      }
    });

    // Handle ongoing light session if light is currently turned ON and range includes now
    if (lastOnTime) {
      const now = new Date();
      if (now >= lastOnTime && endDate >= now) {
        const duration = now - lastOnTime;
        const year = lastOnTime.getFullYear();
        const month = String(lastOnTime.getMonth() + 1).padStart(2, '0');
        const day = String(lastOnTime.getDate()).padStart(2, '0');
        const dateStr = `${year}-${month}-${day}`;

        if (dailyStats[dateStr]) {
          dailyStats[dateStr].lightDurationMs += duration;
        }
      }
    }

    // 4. Build final result array
    return dates.map(d => {
      const stats = dailyStats[d];
      const parts = d.split('-');
      const label = `${parts[2]}/${parts[1]}`; // 'DD/MM'

      return {
        date: d,
        label,
        temp: stats.tempCount > 0 ? stats.tempSum / stats.tempCount : null,
        hum: stats.humCount > 0 ? stats.humSum / stats.humCount : null,
        lightMs: stats.lightDurationMs,
      };
    });
  }
}

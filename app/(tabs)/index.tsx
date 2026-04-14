import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import React, { useEffect, useRef, useState } from 'react';
import {
  Alert,
  Animated,
  FlatList,
  LayoutAnimation,
  PanResponder,
  Platform,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  UIManager,
  View,
} from 'react-native';

// Enable LayoutAnimation for Android
if (
  Platform.OS === 'android' &&
  UIManager.setLayoutAnimationEnabledExperimental
) {
  UIManager.setLayoutAnimationEnabledExperimental(true);
}

// Types
interface TodoItem {
  id: string;
  title: string;
  description?: string;
  completed: boolean;
  priority: 'high' | 'medium' | 'low';
  createdAt: string;
}

type FilterType = 'all' | 'active' | 'completed';

export default function App() {
  const [todos, setTodos] = useState<TodoItem[]>([]);
  const [text, setText] = useState('');
  const [description, setDescription] = useState('');
  const [priority, setPriority] = useState<'high' | 'medium' | 'low'>('medium');
  const [filter, setFilter] = useState<FilterType>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [showAddForm, setShowAddForm] = useState(false);
  
  // Animation values
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const slideAnim = useRef(new Animated.Value(50)).current;

  // Load todos from AsyncStorage and animate entrance
  useEffect(() => {
    loadTodos();

    Animated.parallel([
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 800,
        useNativeDriver: true,
      }),
      Animated.timing(slideAnim, {
        toValue: 0,
        duration: 600,
        useNativeDriver: true,
      }),
    ]).start();
  }, [fadeAnim, slideAnim]);

  // Save todos whenever they change
  useEffect(() => {
    saveTodos(todos);
  }, [todos]);

  const loadTodos = async () => {
    try {
      const stored = await AsyncStorage.getItem('@todos');
      if (stored) {
        setTodos(JSON.parse(stored));
      }
    } catch (error) {
      console.error('Error loading todos:', error);
    }
  };

  const saveTodos = async (newTodos: TodoItem[]) => {
    try {
      await AsyncStorage.setItem('@todos', JSON.stringify(newTodos));
    } catch (error) {
      console.error('Error saving todos:', error);
    }
  };

  // CREATE / UPDATE
  const handleAddTodo = () => {
    if (!text.trim()) return;

    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);

    if (editingId) {
      setTodos(
        todos.map((item) =>
          item.id === editingId
            ? { ...item, title: text.trim(), description: description.trim(), priority }
            : item
        )
      );
      setEditingId(null);
    } else {
      const newTodo: TodoItem = {
        id: Date.now().toString(),
        title: text.trim(),
        description: description.trim(),
        completed: false,
        priority,
        createdAt: new Date().toISOString(),
      };
      setTodos([newTodo, ...todos]);
    }

    setText('');
    setDescription('');
    setPriority('medium');
    setShowAddForm(false);
  };

  // DELETE
  const deleteTodo = (id: string) => {
    Alert.alert('Hapus Tugas?', 'Apakah kamu yakin ingin menghapus tugas ini?', [
      { text: 'Batal', style: 'cancel' },
      {
        text: 'Hapus',
        style: 'destructive',
        onPress: () => {
          LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
          setTodos(todos.filter((item) => item.id !== id));
        },
      },
    ]);
  };

  // TOGGLE COMPLETED
  const toggleComplete = (id: string) => {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setTodos(
      todos.map((item) =>
        item.id === id ? { ...item, completed: !item.completed } : item
      )
    );
  };

  // EDIT
  const editTodo = (item: TodoItem) => {
    setText(item.title);
    setDescription(item.description || '');
    setPriority(item.priority);
    setEditingId(item.id);
    setShowAddForm(true);
  };

  // FILTER & SEARCH
  const filteredTodos = todos.filter((todo) => {
    const matchesFilter =
      filter === 'all' ||
      (filter === 'active' && !todo.completed) ||
      (filter === 'completed' && todo.completed);

    const matchesSearch = todo.title
      .toLowerCase()
      .includes(searchQuery.toLowerCase());

    return matchesFilter && matchesSearch;
  });

  // Stats
  const totalTodos = todos.length;
  const completedTodos = todos.filter((t) => t.completed).length;
  const progressPercentage = totalTodos > 0 ? (completedTodos / totalTodos) * 100 : 0;

  // Priority Colors
  const getPriorityColor = (priority: string) => {
    switch (priority) {
      case 'high':
        return '#ef4444';
      case 'medium':
        return '#f59e0b';
      case 'low':
        return '#22c55e';
      default:
        return '#6b7280';
    }
  };

  const getPriorityLabel = (priority: string) => {
    switch (priority) {
      case 'high':
        return '🔴 Tinggi';
      case 'medium':
        return '🟡 Sedang';
      case 'low':
        return '🟢 Rendah';
      default:
        return '';
    }
  };

  // Render Todo Item
  const renderTodoItem = ({ item, index }: { item: TodoItem; index: number }) => {
    const translateX = new Animated.Value(0);

    const panResponder = PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onPanResponderMove: (_, gestureState) => {
        if (gestureState.dx < 0) {
          translateX.setValue(gestureState.dx);
        }
      },
      onPanResponderRelease: (_, gestureState) => {
        if (gestureState.dx < -100) {
          deleteTodo(item.id);
        } else {
          Animated.spring(translateX, {
            toValue: 0,
            useNativeDriver: true,
          }).start();
        }
      },
    });

    return (
      <Animated.View
        style={[
          styles.todoCard,
          { transform: [{ translateX }] },
          item.completed && styles.completedCard,
        ]}
        {...panResponder.panHandlers}
      >
        {/* Priority Indicator */}
        <View style={[styles.priorityIndicator, { backgroundColor: getPriorityColor(item.priority) }]} />

        <TouchableOpacity
          style={styles.todoContent}
          onPress={() => toggleComplete(item.id)}
          activeOpacity={0.7}
        >
          {/* Checkbox */}
          <Animated.View style={[styles.checkbox, item.completed && styles.checkboxChecked]}>
            {item.completed && <Ionicons name="checkmark" size={16} color="#fff" />}
          </Animated.View>

          {/* Text Content */}
          <View style={styles.todoTextContainer}>
            <Text style={[styles.todoTitle, item.completed && styles.todoTitleCompleted]}>
              {item.title}
            </Text>
            {item.description ? (
              <Text style={styles.todoDescription} numberOfLines={2}>
                {item.description}
              </Text>
            ) : null}
            <View style={styles.todoMeta}>
              <Text style={styles.priorityBadge}>{getPriorityLabel(item.priority)}</Text>
              <Text style={styles.dateText}>
                {new Date(item.createdAt).toLocaleDateString('id-ID')}
              </Text>
            </View>
          </View>
        </TouchableOpacity>

        {/* Actions */}
        <View style={styles.todoActions}>
          <TouchableOpacity
            onPress={() => editTodo(item)}
            style={styles.actionButton}
            activeOpacity={0.6}
          >
            <Ionicons name="create-outline" size={20} color="#3b82f6" />
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => deleteTodo(item.id)}
            style={styles.actionButton}
            activeOpacity={0.6}
          >
            <Ionicons name="trash-outline" size={20} color="#ef4444" />
          </TouchableOpacity>
        </View>
      </Animated.View>
    );
  };

  return (
    <View style={styles.container}>
      {/* Header */}
      <Animated.View
        style={[styles.header, { opacity: fadeAnim, transform: [{ translateY: slideAnim }] }]}
      >
        <View style={styles.headerTop}>
          <View>
            <Text style={styles.greeting}>Halo! 👋</Text>
            <Text style={styles.headerTitle}>My Tasks</Text>
          </View>
          <View style={styles.avatar}>
            <Ionicons name="person" size={28} color="#fff" />
          </View>
        </View>

        {/* Progress Card */}
        <View style={styles.progressCard}>
          <View style={styles.progressInfo}>
            <Text style={styles.progressTitle}>Progress Hari Ini</Text>
            <Text style={styles.progressStats}>
              {completedTodos}/{totalTodos} selesai
            </Text>
          </View>
          <View style={styles.progressBarContainer}>
            <View style={[styles.progressBar, { width: `${progressPercentage}%` }]} />
          </View>
        </View>
      </Animated.View>

      {/* Search Bar */}
      <View style={styles.searchContainer}>
        <Ionicons name="search" size={20} color="#94a3b8" />
        <TextInput
          value={searchQuery}
          onChangeText={setSearchQuery}
          placeholder="Cari tugas..."
          placeholderTextColor="#94a3b8"
          style={styles.searchInput}
        />
        {searchQuery.length > 0 && (
          <TouchableOpacity onPress={() => setSearchQuery('')}>
            <Ionicons name="close-circle" size={20} color="#94a3b8" />
          </TouchableOpacity>
        )}
      </View>

      {/* Filters */}
      <View style={styles.filtersContainer}>
        {(['all', 'active', 'completed'] as FilterType[]).map((f) => (
          <TouchableOpacity
            key={f}
            onPress={() => setFilter(f)}
            style={[styles.filterButton, filter === f && styles.filterButtonActive]}
          >
            <Text style={[styles.filterText, filter === f && styles.filterTextActive]}>
              {f === 'all' ? 'Semua' : f === 'active' ? 'Aktif' : 'Selesai'}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {/* Add Button */}
      <TouchableOpacity
        onPress={() => setShowAddForm(!showAddForm)}
        style={styles.addButton}
        activeOpacity={0.8}
      >
        <Ionicons name={showAddForm ? 'close' : 'add'} size={24} color="#fff" />
        <Text style={styles.addButtonText}>{showAddForm ? 'Tutup' : 'Tambah Tugas'}</Text>
      </TouchableOpacity>

      {/* Add Form */}
      {showAddForm && (
        <Animated.View style={styles.addForm}>
          <TextInput
            value={text}
            onChangeText={setText}
            placeholder="Judul tugas..."
            placeholderTextColor="#94a3b8"
            style={styles.input}
          />
          <TextInput
            value={description}
            onChangeText={setDescription}
            placeholder="Deskripsi (opsional)..."
            placeholderTextColor="#94a3b8"
            style={[styles.input, styles.textArea]}
            multiline
            numberOfLines={2}
          />

          {/* Priority Selector */}
          <View style={styles.prioritySelector}>
            <Text style={styles.priorityLabel}>Prioritas:</Text>
            {(['high', 'medium', 'low'] as const).map((p) => (
              <TouchableOpacity
                key={p}
                onPress={() => setPriority(p)}
                style={[styles.priorityOption, priority === p && { borderColor: getPriorityColor(p), borderWidth: 2 }]}
              >
                <View style={[styles.priorityDot, { backgroundColor: getPriorityColor(p) }]} />
              </TouchableOpacity>
            ))}
          </View>

          <TouchableOpacity
            onPress={handleAddTodo}
            style={styles.submitButton}
            disabled={!text.trim()}
          >
            <Text style={styles.submitButtonText}>
              {editingId ? 'Update Tugas' : 'Simpan Tugas'}
            </Text>
            <Ionicons name={editingId ? 'checkmark-done' : 'add-circle'} size={20} color="#fff" />
          </TouchableOpacity>
        </Animated.View>
      )}

      {/* Todo List */}
      <FlatList
        data={filteredTodos}
        renderItem={renderTodoItem}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
        ListEmptyComponent={
          <View style={styles.emptyState}>
            <Ionicons name="clipboard-outline" size={80} color="#475569" />
            <Text style={styles.emptyTitle}>Belum ada tugas</Text>
            <Text style={styles.emptySubtitle}>
              {searchQuery
                ? `Tidak ditemukan hasil untuk "${searchQuery}"`
                : 'Tap "Tambah Tugas" untuk mulai!'}
            </Text>
          </View>
        }
      />

      {/* Footer */}
      {todos.length > 0 && (
        <View style={styles.footer}>
          <Text style={styles.footerText}>
            {filteredTodos.length} dari {totalTodos} tugas
          </Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0f172a',
  },

  // Header
  header: {
    paddingTop: 60,
    paddingHorizontal: 20,
    paddingBottom: 20,
    backgroundColor: '#667eea',
  },
  headerTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
  },
  greeting: {
    fontSize: 14,
    color: '#e2e8f0',
    marginBottom: 4,
  },
  headerTitle: {
    fontSize: 32,
    fontWeight: 'bold',
    color: '#ffffff',
  },
  avatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: 'rgba(255,255,255,0.2)',
    justifyContent: 'center',
    alignItems: 'center',
  },

  // Progress Card
  progressCard: {
    backgroundColor: 'rgba(255,255,255,0.15)',
    borderRadius: 16,
    padding: 16,
    backdropFilter: 'blur(10px)',
  },
  progressInfo: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  progressTitle: {
    color: '#e2e8f0',
    fontSize: 14,
  },
  progressStats: {
    color: '#ffffff',
    fontSize: 18,
    fontWeight: 'bold',
  },
  progressBarContainer: {
    height: 8,
    backgroundColor: 'rgba(255,255,255,0.2)',
    borderRadius: 4,
    overflow: 'hidden',
  },
  progressBar: {
    height: '100%',
    backgroundColor: '#22c55e',
    borderRadius: 4,
  },

  // Search
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginHorizontal: 20,
    marginTop: 20,
    backgroundColor: '#1e293b',
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  searchInput: {
    flex: 1,
    marginLeft: 10,
    color: '#ffffff',
    fontSize: 16,
  },

  // Filters
  filtersContainer: {
    flexDirection: 'row',
    marginHorizontal: 20,
    marginTop: 16,
    gap: 10,
  },
  filterButton: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: '#1e293b',
  },
  filterButtonActive: {
    backgroundColor: '#3b82f6',
  },
  filterText: {
    color: '#94a3b8',
    fontWeight: '600',
    fontSize: 13,
  },
  filterTextActive: {
    color: '#ffffff',
  },

  // Add Button
  addButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginHorizontal: 20,
    marginTop: 20,
    backgroundColor: '#8b5cf6',
    paddingVertical: 14,
    borderRadius: 12,
    gap: 8,
  },
  addButtonText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: 'bold',
  },

  // Add Form
  addForm: {
    marginHorizontal: 20,
    marginTop: 16,
    backgroundColor: '#1e293b',
    borderRadius: 16,
    padding: 16,
    gap: 12,
  },
  input: {
    backgroundColor: '#0f172a',
    borderRadius: 10,
    paddingHorizontal: 16,
    paddingVertical: 12,
    color: '#ffffff',
    fontSize: 16,
  },
  textArea: {
    minHeight: 60,
    textAlignVertical: 'top',
  },
  prioritySelector: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  priorityLabel: {
    color: '#94a3b8',
    fontSize: 14,
  },
  priorityOption: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#0f172a',
    justifyContent: 'center',
    alignItems: 'center',
  },
  priorityDot: {
    width: 16,
    height: 16,
    borderRadius: 8,
  },
  submitButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#22c55e',
    paddingVertical: 14,
    borderRadius: 12,
  },
  submitButtonText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: 'bold',
  },

  // List
  listContent: {
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 100,
  },

  // Todo Card
  todoCard: {
    flexDirection: 'row',
    backgroundColor: '#1e293b',
    borderRadius: 16,
    marginBottom: 12,
    overflow: 'hidden',
    elevation: 3,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 3.84,
  },
  completedCard: {
    opacity: 0.7,
  },
  priorityIndicator: {
    width: 4,
  },
  todoContent: {
    flex: 1,
    flexDirection: 'row',
    padding: 16,
    alignItems: 'flex-start',
  },
  checkbox: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: '#64748b',
    marginRight: 12,
    marginTop: 2,
    justifyContent: 'center',
    alignItems: 'center',
  },
  checkboxChecked: {
    backgroundColor: '#22c55e',
    borderColor: '#22c55e',
  },
  todoTextContainer: {
    flex: 1,
  },
  todoTitle: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 4,
  },
  todoTitleCompleted: {
    textDecorationLine: 'line-through',
    color: '#64748b',
  },
  todoDescription: {
    color: '#94a3b8',
    fontSize: 13,
    marginBottom: 8,
  },
  todoMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  priorityBadge: {
    fontSize: 11,
    color: '#94a3b8',
  },
  dateText: {
    fontSize: 11,
    color: '#64748b',
  },
  todoActions: {
    justifyContent: 'center',
    paddingRight: 12,
    gap: 8,
  },
  actionButton: {
    padding: 8,
  },

  // Empty State
  emptyState: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 60,
  },
  emptyTitle: {
    color: '#ffffff',
    fontSize: 20,
    fontWeight: 'bold',
    marginTop: 16,
  },
  emptySubtitle: {
    color: '#64748b',
    fontSize: 14,
    marginTop: 8,
    textAlign: 'center',
  },

  // Footer
  footer: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: '#1e293b',
    paddingVertical: 12,
    alignItems: 'center',
  },
  footerText: {
    color: '#64748b',
    fontSize: 13,
  },
});
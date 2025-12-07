import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  ScrollView,
  RefreshControl,
  TouchableOpacity,
  Modal,
  TextInput,
  Alert,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { TaskCard } from '../../components/tasks';
import { obtenerTareas, crearTarea, asignarReponedor } from '../../api/tareaService';
import { obtenerReponedoresAsignados } from '../../api/supervisorService';
import type { Tarea } from '../../types';
import { Picker } from '@react-native-picker/picker';

interface TaskMetricsData {
  total: number;
  completed: number;
  inProgress: number;
  pending: number;
}

interface FilterButton {
  key: string;
  label: string;
  color: string;
}

export const SupervisorTasksScreen: React.FC = () => {
  const [tasks, setTasks] = useState<Tarea[]>([]);
  const [metrics, setMetrics] = useState<TaskMetricsData>({
    total: 0,
    completed: 0,
    inProgress: 0,
    pending: 0,
  });
  const [refreshing, setRefreshing] = useState(false);
  const [loading, setLoading] = useState(true);
  const [modalVisible, setModalVisible] = useState(false);
  const [selectedFilter, setSelectedFilter] = useState<string>('todas');
  const [assignModalVisible, setAssignModalVisible] = useState(false);
  const [selectedTaskId, setSelectedTaskId] = useState<number | null>(null);
  const [reponedores, setReponedores] = useState<any[]>([]);
  const [selectedReponedor, setSelectedReponedor] = useState<string>('');
  const [assignLoading, setAssignLoading] = useState(false);

  const loadTasks = useCallback(async () => {
    try {
      setLoading(true);
      
      // Supervisor puede ver todas las tareas
      const tasksData = await obtenerTareas();
      
      // Calcular métricas de forma eficiente en un solo recorrido
      const metricsData = tasksData.reduce((acc, task) => {
        acc.total++;
        if (task.estado === 'completada') acc.completed++;
        else if (task.estado === 'en progreso') acc.inProgress++;
        else if (task.estado === 'pendiente') acc.pending++;
        return acc;
      }, { total: 0, completed: 0, inProgress: 0, pending: 0 });
      
      setTasks(tasksData);
      setMetrics(metricsData);
    } catch (error: any) {
      console.error('Error loading tasks:', error);
      Alert.alert('Error', 'No se pudieron cargar las tareas');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadTasks();
  }, []);

  // Usar useMemo para evitar recalcular el filtro innecesariamente
  const filteredTasks = useMemo(() => {
    if (selectedFilter === 'completadas') {
      return tasks.filter((t) => t.estado === 'completada');
    } else if (selectedFilter === 'en_progreso') {
      return tasks.filter((t) => t.estado === 'en progreso');
    } else if (selectedFilter === 'pendientes') {
      return tasks.filter((t) => t.estado === 'pendiente');
    }
    return tasks;
  }, [selectedFilter, tasks]);

  const onRefresh = () => {
    setRefreshing(true);
    loadTasks();
  };

  const handleFilterChange = (filter: string) => {
    setSelectedFilter(filter);
  };

  const handleCreateTask = useCallback(() => {
    setModalVisible(true);
  }, []);

  const handleAssignTask = useCallback(async (taskId: number) => {
    try {
      setSelectedTaskId(taskId);
      
      // Cargar reponedores primero
      try {
        const reponedoresData = await obtenerReponedoresAsignados();
        setReponedores(reponedoresData);
        
        if (reponedoresData.length === 0) {
          Alert.alert(
            'Sin Reponedores',
            'No hay reponedores disponibles para asignar. Primero debes crear reponedores.',
            [{ text: 'OK' }]
          );
          return;
        }
        
        // Abrir modal solo si hay reponedores
        setAssignModalVisible(true);
      } catch (error: any) {
        Alert.alert(
          'Error',
          'No se pudieron cargar los reponedores. Inténtalo de nuevo.',
          [{ text: 'OK' }]
        );
      }
    } catch (error) {
      Alert.alert('Error', 'Ocurrió un error inesperado');
    }
  }, []);

  const handleConfirmAssign = useCallback(async () => {
    if (!selectedTaskId || !selectedReponedor) {
      Alert.alert('Error', 'Debes seleccionar un reponedor');
      return;
    }

    try {
      setAssignLoading(true);
      
      const reponedorIdNum = parseInt(selectedReponedor);
      if (isNaN(reponedorIdNum)) {
        throw new Error('ID de reponedor inválido');
      }

      await asignarReponedor(selectedTaskId, reponedorIdNum);
      
      Alert.alert('Éxito', 'Reponedor asignado correctamente', [
        {
          text: 'OK',
          onPress: () => {
            setAssignModalVisible(false);
            setSelectedReponedor('');
            setSelectedTaskId(null);
            // Recargar tareas
            loadTasks();
          },
        },
      ]);
    } catch (error: any) {
      const statusCode = error?.response?.status;
      const errorDetail = error?.response?.data?.detail;
      
      // Extraer mensaje según el formato
      let errorMessage = 'No se pudo asignar el reponedor';
      if (typeof errorDetail === 'string') {
        errorMessage = errorDetail;
      } else if (errorDetail?.mensaje) {
        errorMessage = errorDetail.sugerencia || errorDetail.mensaje;
      } else if (error?.message) {
        errorMessage = error.message;
      }
      
      // Manejar errores de validación de negocio como avisos
      // 402: Límite de plan, 404: No encontrado, 409: Conflicto, 422: Validación
      if ([402, 404, 409, 422].includes(statusCode)) {
        Alert.alert('Aviso', errorMessage, [
          {
            text: 'Entendido',
            onPress: () => {
              setAssignModalVisible(false);
              setSelectedReponedor('');
              setSelectedTaskId(null);
            },
          },
        ]);
      } else {
        // Otros errores como error real
        Alert.alert('Error', errorMessage, [
          {
            text: 'OK',
            onPress: () => {
              setAssignModalVisible(false);
              setSelectedReponedor('');
              setSelectedTaskId(null);
            },
          },
        ]);
      }
    } finally {
      setAssignLoading(false);
    }
  }, [selectedTaskId, selectedReponedor, loadTasks]);

  const renderTaskItem = useCallback(({ item }: { item: Tarea }) => (
    <TaskCard 
      task={item} 
      onAssign={handleAssignTask}
    />
  ), [handleAssignTask]);

  const ListHeaderComponent = useCallback(() => (
    <>
      {/* Header */}
      <View style={styles.header}>
        <View>
          <Text style={styles.title}>Gestión de Tareas</Text>
          <Text style={styles.subtitle}>Todas las tareas del sistema</Text>
        </View>
        <TouchableOpacity style={styles.createButton} onPress={handleCreateTask}>
          <Ionicons name="add-circle" size={32} color="#3b82f6" />
        </TouchableOpacity>
      </View>

      {/* Métricas */}
      <View style={styles.metricsContainer}>
        <View style={styles.metricsGrid}>
          <View style={[styles.metricCard, { backgroundColor: '#EFF6FF' }]}>
            <Text style={[styles.metricValue, { color: '#3b82f6' }]}>{metrics.total}</Text>
            <Text style={styles.metricLabel}>Total</Text>
          </View>
          <View style={[styles.metricCard, { backgroundColor: '#FEF3C7' }]}>
            <Text style={[styles.metricValue, { color: '#f59e0b' }]}>{metrics.inProgress}</Text>
            <Text style={styles.metricLabel}>En Progreso</Text>
          </View>
          <View style={[styles.metricCard, { backgroundColor: '#F0FDF4' }]}>
            <Text style={[styles.metricValue, { color: '#10b981' }]}>{metrics.completed}</Text>
            <Text style={styles.metricLabel}>Completadas</Text>
          </View>
          <View style={[styles.metricCard, { backgroundColor: '#EDE9FE' }]}>
            <Text style={[styles.metricValue, { color: '#6366f1' }]}>{metrics.pending}</Text>
            <Text style={styles.metricLabel}>Pendientes</Text>
          </View>
        </View>
      </View>

      {/* Filtros */}
      <View style={styles.filtersContainer}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          <TouchableOpacity
            style={[
              styles.filterButton,
              selectedFilter === 'todas' && styles.filterButtonActive,
            ]}
            onPress={() => handleFilterChange('todas')}
          >
            <Text
              style={[
                styles.filterButtonText,
                selectedFilter === 'todas' && styles.filterButtonTextActive,
              ]}
            >
              Todas
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[
              styles.filterButton,
              selectedFilter === 'en_progreso' && styles.filterButtonActive,
            ]}
            onPress={() => handleFilterChange('en_progreso')}
          >
            <Text
              style={[
                styles.filterButtonText,
                selectedFilter === 'en_progreso' && styles.filterButtonTextActive,
              ]}
            >
              En Progreso
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[
              styles.filterButton,
              selectedFilter === 'pendientes' && styles.filterButtonActive,
            ]}
            onPress={() => handleFilterChange('pendientes')}
          >
            <Text
              style={[
                styles.filterButtonText,
                selectedFilter === 'pendientes' && styles.filterButtonTextActive,
              ]}
            >
              Pendientes
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[
              styles.filterButton,
              selectedFilter === 'completadas' && styles.filterButtonActive,
            ]}
            onPress={() => handleFilterChange('completadas')}
          >
            <Text
              style={[
                styles.filterButtonText,
                selectedFilter === 'completadas' && styles.filterButtonTextActive,
              ]}
            >
              Completadas
            </Text>
          </TouchableOpacity>
        </ScrollView>
      </View>

      {/* Header de lista de tareas */}
      <View style={styles.tasksContainer}>
        <View style={styles.tasksHeader}>
          <Text style={styles.tasksTitle}>
            {selectedFilter === 'todas' ? 'Todas las Tareas' :
             selectedFilter === 'completadas' ? 'Tareas Completadas' :
             selectedFilter === 'en_progreso' ? 'En Progreso' :
             'Tareas Pendientes'}
          </Text>
          <Text style={styles.tasksCount}>{filteredTasks.length}</Text>
        </View>
      </View>
    </>
  ), [metrics, selectedFilter, filteredTasks.length, handleFilterChange, handleCreateTask]);

  const ListEmptyComponent = useCallback(() => (
    <View style={styles.emptyState}>
      <Ionicons name="file-tray-outline" size={64} color="#d1d5db" />
      <Text style={styles.emptyStateText}>
        {selectedFilter === 'todas'
          ? 'No hay tareas registradas'
          : `No hay tareas ${selectedFilter.replace('_', ' ')}`}
      </Text>
    </View>
  ), [selectedFilter]);

  const ListFooterComponent = useCallback(() => (
    <View style={styles.tipCard}>
      <View style={styles.tipHeader}>
        <Ionicons name="bulb" size={20} color="#f59e0b" />
        <Text style={styles.tipTitle}>Consejo</Text>
      </View>
      <Text style={styles.tipText}>
        Asigna tareas de forma equitativa entre los reponedores para optimizar el trabajo.
      </Text>
    </View>
  ), []);

  const keyExtractor = useCallback((item: Tarea) => item.id_tarea.toString(), []);

  if (loading) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={[styles.container, { justifyContent: 'center', alignItems: 'center' }]}>
          <ActivityIndicator size="large" color="#3b82f6" />
          <Text style={{ marginTop: 10, color: '#6B7280' }}>Cargando tareas...</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <FlatList
        data={filteredTasks}
        renderItem={renderTaskItem}
        keyExtractor={keyExtractor}
        ListHeaderComponent={ListHeaderComponent}
        ListEmptyComponent={ListEmptyComponent}
        ListFooterComponent={ListFooterComponent}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }
        contentContainerStyle={styles.flatListContent}
        removeClippedSubviews={true}
        maxToRenderPerBatch={10}
        updateCellsBatchingPeriod={50}
        initialNumToRender={10}
        windowSize={10}
      />

      {/* Modal para asignar reponedor */}
      <Modal
        animationType="slide"
        transparent={true}
        visible={assignModalVisible}
        onRequestClose={() => setAssignModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Asignar Reponedor</Text>
              <TouchableOpacity onPress={() => setAssignModalVisible(false)}>
                <Ionicons name="close" size={24} color="#666" />
              </TouchableOpacity>
            </View>

            <View style={styles.modalBody}>
              <Text style={styles.inputLabel}>Selecciona un reponedor:</Text>
              <View style={styles.pickerContainer}>
                <Picker
                  selectedValue={selectedReponedor}
                  onValueChange={(itemValue) => setSelectedReponedor(itemValue)}
                  style={styles.picker}
                >
                  <Picker.Item label="Seleccionar reponedor..." value="" />
                  {reponedores.map((rep) => (
                    <Picker.Item
                      key={rep.id_usuario}
                      label={rep.nombre}
                      value={rep.id_usuario.toString()}
                    />
                  ))}
                </Picker>
              </View>
            </View>

            <View style={styles.modalActions}>
              <TouchableOpacity
                style={[styles.modalButton, styles.cancelButton]}
                onPress={() => {
                  setAssignModalVisible(false);
                  setSelectedReponedor('');
                }}
              >
                <Text style={styles.cancelButtonText}>Cancelar</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.modalButton, styles.confirmButton]}
                onPress={handleConfirmAssign}
                disabled={assignLoading || !selectedReponedor}
              >
                {assignLoading ? (
                  <ActivityIndicator color="#fff" />
                ) : (
                  <Text style={styles.confirmButtonText}>Asignar</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Modal para crear tarea */}
      <Modal
        animationType="slide"
        transparent={true}
        visible={modalVisible}
        onRequestClose={() => setModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Nueva Tarea</Text>
              <TouchableOpacity onPress={() => setModalVisible(false)}>
                <Ionicons name="close" size={24} color="#6B7280" />
              </TouchableOpacity>
            </View>

            <Text style={styles.modalText}>
              Funcionalidad de creación de tareas en desarrollo.
            </Text>

            <TouchableOpacity
              style={styles.modalButton}
              onPress={() => setModalVisible(false)}
            >
              <Text style={styles.modalButtonText}>Cerrar</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F9FAFB',
  },
  flatListContent: {
    flexGrow: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 20,
    paddingTop: 10,
  },
  title: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#1F2937',
    marginBottom: 4,
  },
  subtitle: {
    fontSize: 15,
    color: '#6B7280',
  },
  createButton: {
    padding: 8,
  },
  metricsContainer: {
    paddingHorizontal: 16,
    marginBottom: 16,
  },
  metricsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  metricCard: {
    flex: 1,
    minWidth: '45%',
    padding: 16,
    borderRadius: 12,
    alignItems: 'center',
  },
  metricValue: {
    fontSize: 28,
    fontWeight: 'bold',
    marginBottom: 4,
  },
  metricLabel: {
    fontSize: 12,
    color: '#6B7280',
  },
  filtersContainer: {
    paddingHorizontal: 16,
    marginBottom: 16,
  },
  filterButton: {
    paddingVertical: 8,
    paddingHorizontal: 16,
    marginRight: 8,
    borderRadius: 20,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  filterButtonActive: {
    backgroundColor: '#3b82f6',
    borderColor: '#3b82f6',
  },
  filterButtonText: {
    fontSize: 14,
    fontWeight: '500',
    color: '#6B7280',
  },
  filterButtonTextActive: {
    color: '#FFFFFF',
  },
  tasksContainer: {
    paddingHorizontal: 16,
    marginBottom: 24,
  },
  tasksHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  tasksTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#1F2937',
  },
  tasksCount: {
    fontSize: 16,
    fontWeight: '600',
    color: '#6B7280',
  },
  emptyState: {
    alignItems: 'center',
    paddingVertical: 48,
    gap: 12,
  },
  emptyStateText: {
    fontSize: 14,
    color: '#9CA3AF',
    textAlign: 'center',
  },
  tipCard: {
    backgroundColor: '#FEF3C7',
    borderRadius: 12,
    padding: 16,
    marginHorizontal: 16,
    marginBottom: 24,
  },
  tipHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 8,
  },
  tipTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#92400E',
  },
  tipText: {
    fontSize: 13,
    color: '#78350F',
    lineHeight: 18,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  modalContent: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 24,
    width: '100%',
    maxWidth: 400,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#1F2937',
  },
  modalText: {
    fontSize: 14,
    color: '#6B7280',
    marginBottom: 24,
    textAlign: 'center',
  },
  modalButton: {
    flex: 1,
    borderRadius: 8,
    paddingVertical: 12,
    alignItems: 'center',
  },
  modalButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#FFFFFF',
  },
  modalBody: {
    marginBottom: 24,
  },
  inputLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: '#374151',
    marginBottom: 8,
  },
  pickerContainer: {
    borderWidth: 1,
    borderColor: '#d1d5db',
    borderRadius: 8,
    backgroundColor: '#f9fafb',
    overflow: 'hidden',
  },
  picker: {
    height: 50,
  },
  modalActions: {
    flexDirection: 'row',
    gap: 12,
  },
  cancelButton: {
    backgroundColor: '#e5e7eb',
  },
  cancelButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#374151',
  },
  confirmButton: {
    backgroundColor: '#3b82f6',
  },
  confirmButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#FFFFFF',
  },
});

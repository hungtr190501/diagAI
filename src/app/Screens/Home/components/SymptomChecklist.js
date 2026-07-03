import React from 'react';
import {View, Text, TouchableOpacity} from 'react-native';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import {styles} from '../styles';

export const SymptomChecklist = ({symptoms, selected, onToggle}) => {
  return (
    <View style={styles.symptomList}>
      {symptoms.map((symptom, index) => {
        const isSelected = selected.includes(index);
        return (
          <TouchableOpacity
            key={index}
            style={[
              styles.symptomChip,
              isSelected && styles.symptomChipSelected,
            ]}
            activeOpacity={0.75}
            onPress={() => onToggle(index)}>
            <View
              style={[
                styles.symptomCheckbox,
                isSelected && styles.symptomCheckboxSelected,
              ]}>
              {isSelected && <Icon name="check" size={14} color="#fff" />}
            </View>
            <Text
              style={[
                styles.symptomText,
                isSelected && styles.symptomTextSelected,
              ]}>
              {symptom}
            </Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
};

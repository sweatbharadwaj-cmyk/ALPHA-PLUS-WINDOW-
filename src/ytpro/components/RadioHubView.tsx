import type React from 'react';
import type { RadioCategoryId, RadioStation } from '../data/musicHubs';
import type { AcousticPresetId } from '../lib/audioFxEngine';
import { RadioCosmicWheelView } from '../../components/RadioCosmicWheelView';

interface RadioHubViewProps {
  stations: RadioStation[];
  isLoading: boolean;
  selectedCategory: RadioCategoryId;
  searchQuery: string;
  activeStation: RadioStation | null;
  isPlaying: boolean;
  isBuffering: boolean;
  statusMessage: string | null;
  eqPresetId: AcousticPresetId;
  volume: number;
  favoriteIds: Set<string>;
  subFilters?: string[];
  selectedSubFilter?: string;
  onSelectSubFilter?: (sub: string) => void;
  categorySubFiltersMap?: Record<string, string[]>;
  categoryCounts?: Record<string, number>;
  topHeaderSlot?: React.ReactNode;
  onSelectCategory: (category: RadioCategoryId) => void;
  onSearchRadio: (query: string) => void;
  onClearSearch: () => void;
  onPlayStation: (station: RadioStation) => void;
  onTogglePlay: () => void;
  onNextStation: () => void;
  onPrevStation: () => void;
  onToggleFavorite: (stationId: string) => void;
  onSelectEqPreset: (id: AcousticPresetId) => void;
  onChangeVolume: (vol: number) => void;
}

export function RadioHubView({
  stations,
  isLoading,
  selectedCategory,
  searchQuery,
  activeStation,
  isPlaying,
  isBuffering,
  eqPresetId,
  volume,
  favoriteIds,
  subFilters,
  selectedSubFilter,
  onSelectSubFilter,
  categoryCounts,
  onSelectCategory,
  onSearchRadio,
  onClearSearch,
  onPlayStation,
  onTogglePlay,
  onNextStation,
  onPrevStation,
  onToggleFavorite,
  onSelectEqPreset,
  onChangeVolume,
}: RadioHubViewProps) {
  return (
    <RadioCosmicWheelView
      stations={stations}
      activeStation={activeStation}
      isPlaying={isPlaying}
      isBuffering={isBuffering}
      isLoading={isLoading}
      searchQuery={searchQuery}
      onSearchChange={(q) => {
        if (!q.trim()) onClearSearch();
        else onSearchRadio(q);
      }}
      selectedCategory={selectedCategory}
      onSelectCategory={onSelectCategory}
      categoryCounts={categoryCounts}
      subFilters={subFilters}
      selectedSubFilter={selectedSubFilter}
      onSelectSubFilter={onSelectSubFilter}
      favoriteIds={favoriteIds}
      onToggleFavorite={onToggleFavorite}
      eqPresetId={eqPresetId}
      onSelectEqPreset={onSelectEqPreset}
      volume={volume}
      onChangeVolume={onChangeVolume}
      onPlayStation={(st) => {
        const real = stations.find((s) => s.id === st.id);
        if (real) onPlayStation(real);
      }}
      onTogglePlay={onTogglePlay}
      onNextStation={onNextStation}
      onPrevStation={onPrevStation}
      embedded
    />
  );
}

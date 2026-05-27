import { useState, type KeyboardEvent } from 'react';
import { Box, TextField, IconButton, CircularProgress, Typography, useTheme, ToggleButton, ToggleButtonGroup } from '@mui/material';
import SearchIcon from '@mui/icons-material/Search';
import { useDownloadStore } from '../../store/useDownloadStore';
import ModelSearchResult from './ModelSearchResult';

export default function ModelSearch() {
  const theme = useTheme();
  const searchQuery = useDownloadStore((s) => s.searchQuery);
  const searchResults = useDownloadStore((s) => s.searchResults);
  const isSearching = useDownloadStore((s) => s.isSearching);
  const search = useDownloadStore((s) => s.search);
  const source = useDownloadStore((s) => s.source);
  const setSource = useDownloadStore((s) => s.setSource);

  const [localQuery, setLocalQuery] = useState(searchQuery);

  const handleSearch = () => {
    const trimmed = localQuery.trim();
    if (trimmed) {
      search(trimmed);
    }
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      handleSearch();
    }
  };

  return (
    <Box sx={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
      {/* 数据源切换 + 搜索栏 */}
      <Box sx={{ display: 'flex', gap: 1, mb: 2, alignItems: 'center' }}>
        <ToggleButtonGroup
          value={source}
          exclusive
          onChange={(_, val) => val && setSource(val)}
          size="small"
        >
          <ToggleButton value="huggingface">HuggingFace (EN)</ToggleButton>
          <ToggleButton value="modelscope">ModelScope (CN)</ToggleButton>
        </ToggleButtonGroup>
        <TextField
          fullWidth
          size="small"
          placeholder={source === 'modelscope' ? '搜索 ModelScope 模型...' : '搜索 HuggingFace 模型...'}
          value={localQuery}
          onChange={(e) => setLocalQuery(e.target.value)}
          onKeyDown={handleKeyDown}
          sx={{
            '& .MuiOutlinedInput-root': {
              borderRadius: 2,
            },
          }}
        />
        <IconButton
          onClick={handleSearch}
          disabled={isSearching || !localQuery.trim()}
          color="primary"
          sx={{
            bgcolor: theme.palette.primary.main,
            color: theme.palette.primary.contrastText,
            borderRadius: 2,
            px: 2,
            '&:hover': {
              bgcolor: theme.palette.primary.dark,
            },
            '&:disabled': {
              bgcolor: theme.palette.action.disabledBackground,
            },
          }}
        >
          {isSearching ? <CircularProgress size={20} color="inherit" /> : <SearchIcon />}
        </IconButton>
      </Box>

      {/* 搜索结果 */}
      <Box sx={{ flex: 1, overflow: 'auto' }}>
        {isSearching && (
          <Box sx={{ display: 'flex', justifyContent: 'center', py: 4 }}>
            <CircularProgress size={32} />
          </Box>
        )}

        {!isSearching && searchResults.length === 0 && searchQuery && (
          <Box sx={{ display: 'flex', justifyContent: 'center', py: 4 }}>
            <Typography color="text.secondary">未找到匹配的模型</Typography>
          </Box>
        )}

        {!isSearching && searchResults.length === 0 && !searchQuery && (
          <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', py: 8 }}>
            <SearchIcon sx={{ fontSize: 48, color: 'text.disabled', mb: 1 }} />
            <Typography color="text.secondary">
              {source === 'modelscope' ? '输入关键词搜索 ModelScope 模型' : '输入关键词搜索 HuggingFace 模型'}
            </Typography>
          </Box>
        )}

        {!isSearching && searchResults.length > 0 && (
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            {searchResults.map((model) => (
              <ModelSearchResult key={model.id} model={model} />
            ))}
          </Box>
        )}
      </Box>
    </Box>
  );
}

import { useState, useCallback, useMemo } from 'react';
import {
  Box,
  List,
  ListItemButton,
  ListItemText,
  IconButton,
  Typography,
  Button,
  Menu,
  MenuItem,
  TextField,
  InputAdornment,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogContentText,
  DialogActions,
  useTheme,
} from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import MoreVertIcon from '@mui/icons-material/MoreVert';
import DeleteIcon from '@mui/icons-material/Delete';
import EditIcon from '@mui/icons-material/Edit';
import ChatBubbleIcon from '@mui/icons-material/ChatBubble';
import SearchIcon from '@mui/icons-material/Search';
import { useChatStore } from '../../store/useChatStore';
import { useI18n } from '../../i18n';

interface ConversationListProps {
  open: boolean;
}

export default function ConversationList({ open }: ConversationListProps) {
  const theme = useTheme();
  const t = useI18n((s) => s.t);
  const conversations = useChatStore((s) => s.conversations);
  const currentConversationId = useChatStore((s) => s.currentConversationId);
  const createConversation = useChatStore((s) => s.createConversation);
  const deleteConversation = useChatStore((s) => s.deleteConversation);
  const renameConversation = useChatStore((s) => s.renameConversation);
  const switchConversation = useChatStore((s) => s.switchConversation);

  // 右键菜单
  const [menuAnchor, setMenuAnchor] = useState<null | HTMLElement>(null);
  const [menuConvId, setMenuConvId] = useState<string | null>(null);

  // 搜索
  const [searchQuery, setSearchQuery] = useState('');

  // 过滤后的对话列表
  const filteredConversations = useMemo(() => {
    if (!searchQuery.trim()) return conversations;
    const q = searchQuery.toLowerCase();
    return conversations.filter((conv) => conv.title.toLowerCase().includes(q));
  }, [conversations, searchQuery]);

  // 重命名对话框
  const [renameDialogOpen, setRenameDialogOpen] = useState(false);
  const [renameValue, setRenameValue] = useState('');

  // 删除确认对话框
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);

  const handleContextMenu = useCallback(
    (e: React.MouseEvent<HTMLElement>, convId: string) => {
      e.preventDefault();
      setMenuAnchor(e.currentTarget);
      setMenuConvId(convId);
    },
    []
  );

  const handleCloseMenu = useCallback(() => {
    setMenuAnchor(null);
    setMenuConvId(null);
  }, []);

  const handleDelete = useCallback(() => {
    if (menuConvId) {
      setConfirmDeleteOpen(true);
    }
    handleCloseMenu();
  }, [menuConvId, handleCloseMenu]);

  const handleDeleteConfirm = useCallback(() => {
    if (menuConvId) {
      deleteConversation(menuConvId);
    }
    setConfirmDeleteOpen(false);
    setMenuConvId(null);
  }, [menuConvId, deleteConversation]);

  const handleRenameOpen = useCallback(() => {
    if (menuConvId) {
      const conv = conversations.find((c) => c.id === menuConvId);
      if (conv) {
        setRenameValue(conv.title);
        setRenameDialogOpen(true);
      }
    }
    handleCloseMenu();
  }, [menuConvId, conversations, handleCloseMenu]);

  const handleRenameConfirm = useCallback(() => {
    if (menuConvId && renameValue.trim()) {
      renameConversation(menuConvId, renameValue.trim());
    }
    setRenameDialogOpen(false);
    setMenuConvId(null);
  }, [menuConvId, renameValue, renameConversation]);

  const formatTime = useCallback((timestamp: number) => {
    const date = new Date(timestamp);
    const now = new Date();
    const diff = now.getTime() - date.getTime();
    const days = Math.floor(diff / (1000 * 60 * 60 * 24));

    if (days === 0) {
      return date.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' });
    } else if (days === 1) {
      return t('common.yesterday') || (t('locale') === 'en' ? 'Yesterday' : '昨天');
    } else if (days < 7) {
      return `${days}${t('common.daysAgo') || (t('locale') === 'en' ? ' days ago' : '天前')}`;
    } else {
      return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
    }
  }, [t]);

  if (!open) return null;

  return (
    <Box
      sx={{
        width: 260,
        flexShrink: 0,
        borderRight: `1px solid ${theme.palette.divider}`,
        bgcolor: theme.palette.background.paper,
        display: 'flex',
        flexDirection: 'column',
        overflow: 'hidden',
      }}
    >
      {/* 新建对话按钮 */}
      <Box sx={{ p: 1.5 }}>
        <Button
          variant="outlined"
          fullWidth
          startIcon={<AddIcon />}
          onClick={createConversation}
          sx={{
            justifyContent: 'flex-start',
            textTransform: 'none',
            borderRadius: 1.5,
            py: 0.75,
          }}
        >
          {t('chat.newConversation')}
        </Button>
      </Box>

      {/* 搜索框 */}
      <Box sx={{ px: 1.5, pb: 1 }}>
        <TextField
          fullWidth
          size="small"
          placeholder={t('conv.search')}
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          slotProps={{
            input: {
              startAdornment: (
                <InputAdornment position="start">
                  <SearchIcon sx={{ fontSize: 18, color: 'text.disabled' }} />
                </InputAdornment>
              ),
              sx: { fontSize: 13 },
            },
          }}
          variant="outlined"
        />
      </Box>

      {/* 对话列表 */}
      <List sx={{ flex: 1, overflow: 'auto', px: 1, py: 0 }}>
        {filteredConversations.length === 0 ? (
          <Box sx={{ px: 2, py: 4, textAlign: 'center' }}>
            <ChatBubbleIcon
              sx={{ fontSize: 40, color: 'text.disabled', mb: 1 }}
            />
            <Typography variant="caption" color="text.disabled">
              {searchQuery ? t('conv.noResults') : t('conv.noConversations')}
            </Typography>
          </Box>
        ) : (
          filteredConversations.map((conv) => (
            <ListItemButton
              key={conv.id}
              selected={currentConversationId === conv.id}
              onClick={() => switchConversation(conv.id)}
              onContextMenu={(e) => handleContextMenu(e, conv.id)}
              sx={{
                borderRadius: 1.5,
                mb: 0.25,
                px: 1.5,
                py: 1,
                '&.Mui-selected': {
                  bgcolor: `${theme.palette.primary.main}18`,
                  '&:hover': {
                    bgcolor: `${theme.palette.primary.main}25`,
                  },
                },
              }}
            >
              <ListItemText
                primary={conv.title}
                secondary={formatTime(conv.updatedAt)}
                slotProps={{
                  primary: {
                    noWrap: true,
                    sx: {
                      fontSize: 13,
                      fontWeight: currentConversationId === conv.id ? 600 : 400,
                      color: currentConversationId === conv.id
                        ? theme.palette.primary.main
                        : theme.palette.text.primary,
                    },
                  },
                  secondary: {
                    noWrap: true,
                    sx: {
                      fontSize: 11,
                    },
                  },
                }}
              />
              <IconButton
                size="small"
                onClick={(e) => handleContextMenu(e, conv.id)}
                sx={{ opacity: 0.5, '&:hover': { opacity: 1 } }}
              >
                <MoreVertIcon sx={{ fontSize: 16 }} />
              </IconButton>
            </ListItemButton>
          ))
        )}
      </List>

      {/* 右键菜单 */}
      <Menu
        anchorEl={menuAnchor}
        open={Boolean(menuAnchor)}
        onClose={handleCloseMenu}
        transformOrigin={{ horizontal: 'right', vertical: 'top' }}
        anchorOrigin={{ horizontal: 'right', vertical: 'bottom' }}
      >
        <MenuItem onClick={handleRenameOpen}>
          <EditIcon sx={{ fontSize: 18, mr: 1 }} />
          {t('conv.rename')}
        </MenuItem>
        <MenuItem onClick={handleDelete} sx={{ color: 'error.main' }}>
          <DeleteIcon sx={{ fontSize: 18, mr: 1 }} />
          {t('common.delete')}
        </MenuItem>
      </Menu>

      {/* 重命名对话框 */}
      <Dialog
        open={renameDialogOpen}
        onClose={() => setRenameDialogOpen(false)}
        maxWidth="xs"
        fullWidth
      >
        <DialogTitle>{t('conv.renameTitle')}</DialogTitle>
        <DialogContent>
          <TextField
            autoFocus
            fullWidth
            value={renameValue}
            onChange={(e) => setRenameValue(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') handleRenameConfirm();
            }}
            sx={{ mt: 1 }}
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setRenameDialogOpen(false)}>{t('common.cancel')}</Button>
          <Button onClick={handleRenameConfirm} variant="contained">
            {t('conv.confirm')}
          </Button>
        </DialogActions>
      </Dialog>

      {/* 删除确认对话框 */}
      <Dialog open={confirmDeleteOpen} onClose={() => setConfirmDeleteOpen(false)}>
        <DialogTitle>{t('conv.deleteConfirmTitle')}</DialogTitle>
        <DialogContent>
          <DialogContentText>
            {t('conv.deleteConfirmDesc')}
          </DialogContentText>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setConfirmDeleteOpen(false)}>{t('common.cancel')}</Button>
          <Button onClick={handleDeleteConfirm} color="error" variant="contained">
            {t('common.delete')}
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}

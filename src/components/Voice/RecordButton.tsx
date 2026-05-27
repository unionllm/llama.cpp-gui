import { useCallback, useRef, useState } from 'react';
import {
  Box,
  Typography,
  Tooltip,
  CircularProgress,
  useTheme,
  Fade,
} from '@mui/material';
import MicIcon from '@mui/icons-material/Mic';
import MicOffIcon from '@mui/icons-material/MicOff';
import { keyframes } from '@mui/system';

const pulseRing = keyframes`
  0%   { transform: scale(1);   opacity: 0.6; }
  50%  { transform: scale(1.35); opacity: 0.2; }
  100% { transform: scale(1);   opacity: 0.6; }
`;

const pulseRing2 = keyframes`
  0%   { transform: scale(1);   opacity: 0.4; }
  50%  { transform: scale(1.6); opacity: 0.1; }
  100% { transform: scale(1);   opacity: 0.4; }
`;

interface RecordButtonProps {
  mode: 'push_to_talk' | 'always_listen';
  disabled?: boolean;
  loading?: boolean;
  onStart: () => void;
  onStop: () => void;
}

export default function RecordButton({
  mode,
  disabled = false,
  loading = false,
  onStart,
  onStop,
}: RecordButtonProps) {
  const theme = useTheme();
  const [isRecording, setIsRecording] = useState(false);
  const pressedRef = useRef(false);

  const primaryColor = theme.palette.error.main;
  const idleColor = theme.palette.primary.main;

  // ── 推话模式 ──
  const handleMouseDown = useCallback(() => {
    if (mode !== 'push_to_talk' || disabled || loading) return;
    pressedRef.current = true;
    setIsRecording(true);
    onStart();
  }, [mode, disabled, loading, onStart]);

  const handleMouseUp = useCallback(() => {
    if (mode !== 'push_to_talk' || !pressedRef.current) return;
    pressedRef.current = false;
    setIsRecording(false);
    onStop();
  }, [mode, onStop]);

  // ── 常听模式 ──
  const handleClick = useCallback(() => {
    if (mode !== 'always_listen' || disabled || loading) return;
    if (isRecording) {
      setIsRecording(false);
      onStop();
    } else {
      setIsRecording(true);
      onStart();
    }
  }, [mode, disabled, loading, isRecording, onStart, onStop]);

  const color = isRecording ? primaryColor : idleColor;
  const size = 88;

  return (
    <Box
      sx={{
        position: 'relative',
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        width: size * 2.2,
        height: size * 2.2,
        userSelect: 'none',
      }}
    >
      {/* 脉冲圈 1 */}
      {isRecording && (
        <Box
          sx={{
            position: 'absolute',
            width: size,
            height: size,
            borderRadius: '50%',
            bgcolor: color,
            animation: `${pulseRing} 1.4s ease-in-out infinite`,
            pointerEvents: 'none',
          }}
        />
      )}
      {/* 脉冲圈 2 */}
      {isRecording && (
        <Box
          sx={{
            position: 'absolute',
            width: size,
            height: size,
            borderRadius: '50%',
            bgcolor: color,
            animation: `${pulseRing2} 1.4s ease-in-out 0.3s infinite`,
            pointerEvents: 'none',
          }}
        />
      )}

      {/* 主按钮 */}
      <Tooltip
        title={
          loading
            ? '正在处理...'
            : mode === 'push_to_talk'
            ? isRecording
              ? '松开停止录音'
              : '按住开始录音'
            : isRecording
            ? '点击停止录音'
            : '点击开始录音'
        }
      >
        <Box
          onMouseDown={mode === 'push_to_talk' ? handleMouseDown : undefined}
          onMouseUp={mode === 'push_to_talk' ? handleMouseUp : undefined}
          onMouseLeave={mode === 'push_to_talk' ? handleMouseUp : undefined}
          onClick={mode === 'always_listen' ? handleClick : undefined}
          sx={{
            position: 'relative',
            zIndex: 1,
            width: size,
            height: size,
            borderRadius: '50%',
            bgcolor: disabled
              ? theme.palette.action.disabledBackground
              : isRecording
              ? primaryColor
              : idleColor,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            cursor: disabled || loading ? 'not-allowed' : 'pointer',
            boxShadow: isRecording
              ? `0 0 0 4px ${color}33, 0 8px 32px ${color}55`
              : `0 4px 20px ${idleColor}44`,
            transition: 'all 0.2s cubic-bezier(0.4, 0, 0.2, 1)',
            '&:hover': {
              transform: disabled || loading ? 'none' : 'scale(1.06)',
              boxShadow: `0 6px 28px ${color}66`,
            },
            '&:active': {
              transform: disabled || loading ? 'none' : 'scale(0.97)',
            },
          }}
        >
          {loading ? (
            <CircularProgress size={32} sx={{ color: '#fff' }} />
          ) : isRecording ? (
            <MicIcon sx={{ fontSize: 38, color: '#fff' }} />
          ) : (
            <MicOffIcon sx={{ fontSize: 38, color: '#fff' }} />
          )}
        </Box>
      </Tooltip>

      {/* 状态文字 */}
      <Fade in>
        <Typography
          variant="caption"
          sx={{
            position: 'absolute',
            bottom: 4,
            left: '50%',
            transform: 'translateX(-50%)',
            color: isRecording ? primaryColor : theme.palette.text.secondary,
            fontWeight: isRecording ? 600 : 400,
            whiteSpace: 'nowrap',
            letterSpacing: 0.5,
          }}
        >
          {loading
            ? '转写中...'
            : isRecording
            ? mode === 'push_to_talk'
              ? '录音中 • 松开停止'
              : '录音中 • 点击停止'
            : mode === 'push_to_talk'
            ? '按住录音'
            : '点击开始'}
        </Typography>
      </Fade>
    </Box>
  );
}

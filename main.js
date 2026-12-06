const { app, BrowserWindow, ipcMain, shell } = require('electron');
const path = require('path');
const { autoUpdater } = require('electron-updater');

let mainWindow;
let updateState = 'Проверка обновлений доступна после установки приложения';

function sendUpdateStatus(message) {
  updateState = message;
  if (mainWindow && !mainWindow.isDestroyed()) mainWindow.webContents.send('update-status', message);
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1080,
    height: 850,
    minWidth: 360,
    minHeight: 600,
    backgroundColor: '#15151b',
    title: 'Калькулятор игровых очков',
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true
    }
  });
  mainWindow.loadFile(path.join(__dirname, 'index.html'));
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('https://') || url.startsWith('http://')) shell.openExternal(url);
    return { action: 'deny' };
  });
}

app.whenReady().then(() => {
  createWindow();
  if (app.isPackaged) {
    autoUpdater.autoDownload = true;
    autoUpdater.checkForUpdatesAndNotify().catch(err => sendUpdateStatus('Не удалось проверить обновления: ' + err.message));
  }
  app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });
});

ipcMain.handle('app-version', () => app.getVersion());
ipcMain.handle('update-status', () => updateState);
ipcMain.handle('check-for-updates', async () => {
  if (!app.isPackaged) return 'Проверка обновлений работает в установленной версии приложения.';
  try {
    sendUpdateStatus('Проверяем обновления…');
    await autoUpdater.checkForUpdates();
    return updateState;
  } catch (err) {
    const message = 'Ошибка проверки обновлений: ' + err.message;
    sendUpdateStatus(message);
    return message;
  }
});

autoUpdater.on('checking-for-update', () => sendUpdateStatus('Проверяем обновления…'));
autoUpdater.on('update-available', info => sendUpdateStatus('Найдено обновление ' + info.version + '. Загружаем…'));
autoUpdater.on('update-not-available', () => sendUpdateStatus('Установлена последняя версия.'));
autoUpdater.on('download-progress', p => sendUpdateStatus('Загрузка обновления: ' + Math.round(p.percent) + '%'));
autoUpdater.on('update-downloaded', () => sendUpdateStatus('Обновление загружено. Оно установится после перезапуска приложения.'));
autoUpdater.on('error', err => sendUpdateStatus('Ошибка обновления: ' + err.message));

app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });

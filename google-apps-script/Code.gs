
function doGet() {
  return ContentService
    .createTextOutput(JSON.stringify({ ok: true, message: 'ADG cleaning web app is live.' }))
    .setMimeType(ContentService.MimeType.JSON);
}

function doPost(e) {
  try {
    const payload = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    const props = PropertiesService.getScriptProperties();
    const spreadsheetId = props.getProperty('SPREADSHEET_ID');
    const defaultSheetName = props.getProperty('SHEET_NAME') || 'Leads';
    const driveFolderId = props.getProperty('DRIVE_FOLDER_ID');

    if (!spreadsheetId) {
      throw new Error('Missing SPREADSHEET_ID script property.');
    }

    const sheetName = payload.sheetName || defaultSheetName;
    const spreadsheet = SpreadsheetApp.openById(spreadsheetId);
    const sheet = spreadsheet.getSheetByName(sheetName) || spreadsheet.insertSheet(sheetName);

    const fixedHeaders = [
      'submitted_at',
      'form_name',
      'sheet_name',
      'full_address',
      'address_folder_name',
      'address_folder_url',
      'page_url',
      'uploaded_file_names',
      'uploaded_file_urls'
    ];

    const values = payload.values || {};
    const dynamicHeaders = Object.keys(values);
    const requiredHeaders = fixedHeaders.concat(dynamicHeaders.filter(function(key) {
      return fixedHeaders.indexOf(key) === -1;
    }));

    ensureHeaders(sheet, requiredHeaders);

    const addressInfo = resolveAddressFolder_(driveFolderId, payload.fullAddress || values.fullAddress || values.address || 'Unknown Address');
    const fileInfo = saveFilesToFolder_(addressInfo.folder, payload.files || [], payload.formName || 'Unknown Form');

    const rowObject = {
      submitted_at: payload.submittedAt || new Date().toISOString(),
      form_name: payload.formName || 'Unknown Form',
      sheet_name: sheetName,
      full_address: addressInfo.displayName,
      address_folder_name: addressInfo.folder.getName(),
      address_folder_url: addressInfo.folder.getUrl(),
      page_url: payload.pageUrl || '',
      uploaded_file_names: fileInfo.names.join(' | '),
      uploaded_file_urls: fileInfo.urls.join(' | ')
    };

    Object.keys(values).forEach(function(key) {
      rowObject[key] = normalizeCellValue_(values[key]);
    });

    const headers = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0];
    const row = headers.map(function(header) {
      return Object.prototype.hasOwnProperty.call(rowObject, header) ? rowObject[header] : '';
    });

    sheet.appendRow(row);

    return ContentService
      .createTextOutput(JSON.stringify({ ok: true, folderUrl: addressInfo.folder.getUrl() }))
      .setMimeType(ContentService.MimeType.JSON);
  } catch (error) {
    return ContentService
      .createTextOutput(JSON.stringify({ ok: false, error: String(error) }))
      .setMimeType(ContentService.MimeType.JSON);
  }
}

function ensureHeaders(sheet, requiredHeaders) {
  let headers = [];

  if (sheet.getLastRow() > 0 && sheet.getLastColumn() > 0) {
    headers = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0];
  }

  requiredHeaders.forEach(function(header) {
    if (headers.indexOf(header) === -1) {
      headers.push(header);
    }
  });

  if (headers.length === 0) {
    headers = requiredHeaders.slice();
  }

  sheet.getRange(1, 1, 1, headers.length).setValues([headers]);
  sheet.setFrozenRows(1);
}

function resolveAddressFolder_(driveFolderId, rawAddress) {
  if (!driveFolderId) {
    throw new Error('Missing DRIVE_FOLDER_ID script property.');
  }

  const rootFolder = DriveApp.getFolderById(driveFolderId);
  const cleanedAddress = sanitizeFolderName_(String(rawAddress || '').trim()) || 'Unknown Address';
  const matchingFolders = rootFolder.getFoldersByName(cleanedAddress);
  const addressFolder = matchingFolders.hasNext() ? matchingFolders.next() : rootFolder.createFolder(cleanedAddress);

  return {
    displayName: cleanedAddress,
    folder: addressFolder
  };
}

function saveFilesToFolder_(folder, files, formName) {
  const result = { names: [], urls: [] };

  if (!folder || !Array.isArray(files) || files.length === 0) {
    return result;
  }

  const timestamp = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyy-MM-dd_HH-mm-ss');
  const safeFormName = String(formName || 'Form').replace(/[^a-zA-Z0-9_-]+/g, '_');

  files.forEach(function(file, index) {
    if (!file || !file.base64 || !file.name) return;

    const finalName = timestamp + '_' + safeFormName + '_' + (index + 1) + '_' + file.name;
    const blob = Utilities.newBlob(
      Utilities.base64Decode(file.base64),
      file.type || MimeType.PLAIN_TEXT,
      finalName
    );

    const created = folder.createFile(blob);
    result.names.push(created.getName());
    result.urls.push(created.getUrl());
  });

  return result;
}

function sanitizeFolderName_(value) {
  return String(value || '')
    .replace(/[\\/:*?"<>|#%{}~&]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function normalizeCellValue_(value) {
  if (value === null || value === undefined) return '';
  if (Array.isArray(value)) return value.map(normalizeCellValue_).join(' | ');
  if (typeof value === 'object') return JSON.stringify(value);
  if (typeof value === 'boolean') return value ? 'TRUE' : 'FALSE';
  return String(value);
}

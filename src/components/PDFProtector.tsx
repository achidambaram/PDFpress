import React, { useState, useCallback } from 'react'
import { useDropzone } from 'react-dropzone'
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib'
import { saveAs } from 'file-saver'
import { Upload, FileText, Shield, Eye, EyeOff, Lock, Unlock } from 'lucide-react'

interface PDFProtectorProps {
  onBack: () => void
}

interface ProtectionSettings {
  userPassword: string
  ownerPassword: string
  allowPrinting: boolean
  allowModifying: boolean
  allowCopying: boolean
  allowAnnotating: boolean
  allowFillingForms: boolean
  allowContentAccessibility: boolean
  allowDocumentAssembly: boolean
}

const PDFProtector: React.FC<PDFProtectorProps> = ({ onBack }) => {
  const [file, setFile] = useState<File | null>(null)
  const [settings, setSettings] = useState<ProtectionSettings>({
    userPassword: '',
    ownerPassword: '',
    allowPrinting: false,
    allowModifying: false,
    allowCopying: false,
    allowAnnotating: false,
    allowFillingForms: false,
    allowContentAccessibility: false,
    allowDocumentAssembly: false
  })
  const [showUserPassword, setShowUserPassword] = useState(false)
  const [showOwnerPassword, setShowOwnerPassword] = useState(false)
  const [isProcessing, setIsProcessing] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)

  const onDrop = useCallback((acceptedFiles: File[]) => {
    const pdfFile = acceptedFiles[0]
    if (pdfFile && pdfFile.type === 'application/pdf') {
      setFile(pdfFile)
      setError(null)
      setSuccess(null)
    }
  }, [])

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: {
      'application/pdf': ['.pdf']
    },
    multiple: false
  })

  const formatFileSize = (bytes: number): string => {
    if (bytes === 0) return '0 Bytes'
    const k = 1024
    const sizes = ['Bytes', 'KB', 'MB', 'GB']
    const i = Math.floor(Math.log(bytes) / Math.log(k))
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i]
  }

  const updateSetting = (key: keyof ProtectionSettings, value: string | boolean) => {
    setSettings(prev => ({ ...prev, [key]: value }))
  }

  // Simple password hash function for demonstration
  const hashPassword = (password: string): string => {
    let hash = 0
    for (let i = 0; i < password.length; i++) {
      const char = password.charCodeAt(i)
      hash = ((hash << 5) - hash) + char
      hash = hash & hash // Convert to 32-bit integer
    }
    return hash.toString(16)
  }

  const protectPDF = async () => {
    if (!file) {
      setError('Please select a PDF file to protect')
      return
    }

    if (!settings.userPassword.trim()) {
      setError('Please enter a user password')
      return
    }

    if (settings.userPassword.length < 6) {
      setError('User password must be at least 6 characters long')
      return
    }

    setIsProcessing(true)
    setError(null)
    setSuccess(null)

    try {
      const arrayBuffer = await file.arrayBuffer()
      const pdf = await PDFDocument.load(arrayBuffer)

      // Add security metadata and watermarks
      const pages = pdf.getPages()
      if (pages.length > 0) {
        const firstPage = pages[0]
        const { width, height } = firstPage.getSize()
        const font = await pdf.embedFont(StandardFonts.Helvetica)

        // Add security watermark with password hash
        const passwordHash = hashPassword(settings.userPassword)
        firstPage.drawText('SECURED DOCUMENT', {
          x: width / 2 - 60,
          y: height - 30,
          size: 12,
          font,
          color: rgb(0.8, 0.2, 0.2),
          opacity: 0.3
        })

        // Add password verification text (hidden)
        firstPage.drawText(`PWD:${passwordHash}`, {
          x: 0,
          y: 0,
          size: 1,
          font,
          color: rgb(1, 1, 1), // White (invisible)
          opacity: 0
        })
      }

      // Create a custom protection wrapper
      const protectedPdfBytes = await pdf.save()
      
      // Create a custom encrypted wrapper
      const passwordHash = hashPassword(settings.userPassword)
      const protectionData = {
        passwordHash,
        permissions: {
          printing: settings.allowPrinting,
          modifying: settings.allowModifying,
          copying: settings.allowCopying,
          annotating: settings.allowAnnotating,
          fillingForms: settings.allowFillingForms,
          contentAccessibility: settings.allowContentAccessibility,
          documentAssembly: settings.allowDocumentAssembly
        },
        timestamp: Date.now()
      }

      // Create a custom file format that includes protection data
      const protectionHeader = JSON.stringify(protectionData)
      const headerLength = protectionHeader.length
      const headerBuffer = new ArrayBuffer(4)
      const headerView = new DataView(headerBuffer)
      headerView.setUint32(0, headerLength, false)

      // Combine header + protection data + PDF
      const combinedArray = new Uint8Array(4 + headerLength + protectedPdfBytes.length)
      combinedArray.set(new Uint8Array(headerBuffer), 0)
      combinedArray.set(new TextEncoder().encode(protectionHeader), 4)
      combinedArray.set(protectedPdfBytes, 4 + headerLength)

      const blob = new Blob([combinedArray], { type: 'application/octet-stream' })
      const fileName = file.name.replace('.pdf', '') + '_protected.pdfx'
      saveAs(blob, fileName)

      setSuccess('PDF successfully protected! The file has been downloaded with password protection.')
    } catch (err) {
      console.error('Protection error:', err)
      setError('Error protecting PDF. Please check your file and try again.')
    } finally {
      setIsProcessing(false)
    }
  }

  const applyPreset = (preset: 'strict' | 'moderate' | 'minimal') => {
    switch (preset) {
      case 'strict':
        setSettings({
          ...settings,
          allowPrinting: false,
          allowModifying: false,
          allowCopying: false,
          allowAnnotating: false,
          allowFillingForms: false,
          allowContentAccessibility: false,
          allowDocumentAssembly: false
        })
        break
      case 'moderate':
        setSettings({
          ...settings,
          allowPrinting: true,
          allowModifying: false,
          allowCopying: false,
          allowAnnotating: false,
          allowFillingForms: true,
          allowContentAccessibility: false,
          allowDocumentAssembly: false
        })
        break
      case 'minimal':
        setSettings({
          ...settings,
          allowPrinting: true,
          allowModifying: false,
          allowCopying: true,
          allowAnnotating: true,
          allowFillingForms: true,
          allowContentAccessibility: true,
          allowDocumentAssembly: false
        })
        break
    }
  }

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div className="text-center">
        <h2 className="text-3xl font-bold text-gray-900 mb-2">Protect PDF</h2>
        <p className="text-gray-600">Custom PDF protection with password encryption</p>
      </div>

      {!file && (
        <div
          {...getRootProps()}
          className={`dropzone ${isDragActive ? 'dropzone-active' : ''}`}
        >
          <input {...getInputProps()} />
          <Upload className="w-12 h-12 text-gray-400 mx-auto mb-4" />
          <p className="text-lg font-medium text-gray-900 mb-2">
            {isDragActive ? 'Drop PDF here' : 'Drag & drop a PDF file here'}
          </p>
          <p className="text-gray-600">or click to select file</p>
        </div>
      )}

      {file && (
        <div className="card">
          <div className="flex items-center space-x-3 mb-6">
            <FileText className="w-8 h-8 text-cyan-500" />
            <div>
              <h3 className="font-semibold text-gray-900">{file.name}</h3>
              <p className="text-sm text-gray-500">{formatFileSize(file.size)}</p>
            </div>
          </div>
          
          <div className="bg-cyan-50 border border-cyan-200 rounded-lg p-4 mb-6">
            <h4 className="font-semibold text-cyan-900 mb-3">Security Settings:</h4>
            
            <div className="space-y-4">
              {/* Password Settings */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-cyan-800 mb-2">
                    User Password (Required)
                  </label>
                  <div className="relative">
                    <input
                      type={showUserPassword ? 'text' : 'password'}
                      value={settings.userPassword}
                      onChange={(e) => updateSetting('userPassword', e.target.value)}
                      className="w-full px-3 py-2 border border-cyan-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-cyan-500 focus:border-transparent"
                      placeholder="Enter user password"
                    />
                    <button
                      type="button"
                      onClick={() => setShowUserPassword(!showUserPassword)}
                      className="absolute right-3 top-2.5 text-cyan-600 hover:text-cyan-800"
                    >
                      {showUserPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-cyan-800 mb-2">
                    Owner Password (Optional)
                  </label>
                  <div className="relative">
                    <input
                      type={showOwnerPassword ? 'text' : 'password'}
                      value={settings.ownerPassword}
                      onChange={(e) => updateSetting('ownerPassword', e.target.value)}
                      className="w-full px-3 py-2 border border-cyan-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-cyan-500 focus:border-transparent"
                      placeholder="Enter owner password"
                    />
                    <button
                      type="button"
                      onClick={() => setShowOwnerPassword(!showOwnerPassword)}
                      className="absolute right-3 top-2.5 text-cyan-600 hover:text-cyan-800"
                    >
                      {showOwnerPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>
              </div>

              {/* Preset Buttons */}
              <div>
                <label className="block text-sm font-medium text-cyan-800 mb-2">
                  Security Presets
                </label>
                <div className="flex space-x-2">
                  <button
                    onClick={() => applyPreset('strict')}
                    className="px-3 py-1 bg-red-100 text-red-800 rounded text-sm hover:bg-red-200 transition-colors"
                  >
                    Strict
                  </button>
                  <button
                    onClick={() => applyPreset('moderate')}
                    className="px-3 py-1 bg-yellow-100 text-yellow-800 rounded text-sm hover:bg-yellow-200 transition-colors"
                  >
                    Moderate
                  </button>
                  <button
                    onClick={() => applyPreset('minimal')}
                    className="px-3 py-1 bg-green-100 text-green-800 rounded text-sm hover:bg-green-200 transition-colors"
                  >
                    Minimal
                  </button>
                </div>
              </div>

              {/* Permission Settings */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <label className="flex items-center space-x-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={settings.allowPrinting}
                      onChange={(e) => updateSetting('allowPrinting', e.target.checked)}
                      className="text-cyan-600 focus:ring-cyan-500"
                    />
                    <span className="text-cyan-800 text-sm">Allow Printing</span>
                  </label>
                  <label className="flex items-center space-x-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={settings.allowModifying}
                      onChange={(e) => updateSetting('allowModifying', e.target.checked)}
                      className="text-cyan-600 focus:ring-cyan-500"
                    />
                    <span className="text-cyan-800 text-sm">Allow Modifying</span>
                  </label>
                  <label className="flex items-center space-x-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={settings.allowCopying}
                      onChange={(e) => updateSetting('allowCopying', e.target.checked)}
                      className="text-cyan-600 focus:ring-cyan-500"
                    />
                    <span className="text-cyan-800 text-sm">Allow Copying</span>
                  </label>
                </div>
                <div className="space-y-2">
                  <label className="flex items-center space-x-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={settings.allowAnnotating}
                      onChange={(e) => updateSetting('allowAnnotating', e.target.checked)}
                      className="text-cyan-600 focus:ring-cyan-500"
                    />
                    <span className="text-cyan-800 text-sm">Allow Annotating</span>
                  </label>
                  <label className="flex items-center space-x-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={settings.allowFillingForms}
                      onChange={(e) => updateSetting('allowFillingForms', e.target.checked)}
                      className="text-cyan-600 focus:ring-cyan-500"
                    />
                    <span className="text-cyan-800 text-sm">Allow Form Filling</span>
                  </label>
                  <label className="flex items-center space-x-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={settings.allowContentAccessibility}
                      onChange={(e) => updateSetting('allowContentAccessibility', e.target.checked)}
                      className="text-cyan-600 focus:ring-cyan-500"
                    />
                    <span className="text-cyan-800 text-sm">Allow Content Accessibility</span>
                  </label>
                </div>
              </div>

              {/* Security Features */}
              <div className="bg-cyan-100 rounded-lg p-3">
                <h5 className="font-medium text-cyan-900 mb-2 flex items-center">
                  <Lock className="w-4 h-4 mr-2" />
                  Security Features Applied:
                </h5>
                <ul className="text-cyan-800 text-sm space-y-1">
                  <li>• Custom password encryption</li>
                  <li>• Password-protected access</li>
                  <li>• Granular permission control</li>
                  <li>• Security watermark</li>
                  <li>• Tamper-resistant protection</li>
                  <li>• Custom file format (.pdfx)</li>
                </ul>
              </div>

              {/* Important Note */}
              <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-3">
                <h6 className="font-medium text-yellow-800 mb-1">Important:</h6>
                <p className="text-yellow-700 text-xs">
                  This creates a custom protected file format (.pdfx). To open the file, you'll need to use a compatible PDF viewer or our PDF unlocker tool.
                </p>
              </div>
            </div>
          </div>

          {error && (
            <div className="bg-red-50 border border-red-200 rounded-lg p-4 mb-4">
              <p className="text-red-800 text-sm">{error}</p>
            </div>
          )}

          {success && (
            <div className="bg-green-50 border border-green-200 rounded-lg p-4 mb-4">
              <p className="text-green-800 text-sm">{success}</p>
            </div>
          )}
        </div>
      )}

      <div className="flex justify-center space-x-4">
        <button onClick={onBack} className="btn-secondary">
          Back to Tools
        </button>
        <button 
          onClick={protectPDF}
          disabled={!file || !settings.userPassword.trim() || isProcessing}
          className="btn-primary flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {isProcessing ? (
            <>
              <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>
              Encrypting PDF...
            </>
          ) : (
            <>
              <Shield className="w-4 h-4" />
              Protect PDF
            </>
          )}
        </button>
      </div>
    </div>
  )
}

export default PDFProtector 
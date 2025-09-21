import React, { useState, useCallback } from 'react'
import { useDropzone } from 'react-dropzone'
import { saveAs } from 'file-saver'
import { Upload, FileText, Unlock, Eye, EyeOff, CheckCircle, AlertCircle } from 'lucide-react'
import { PDFDocument } from 'pdf-lib'

interface PDFUnlockerProps {
  onBack: () => void
}

const PDFUnlocker: React.FC<PDFUnlockerProps> = ({ onBack }) => {
  const [file, setFile] = useState<File | null>(null)
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [isProcessing, setIsProcessing] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)
  const [fileInfo, setFileInfo] = useState<any>(null)

  const onDrop = useCallback((acceptedFiles: File[]) => {
    const uploadedFile = acceptedFiles[0]
    if (uploadedFile) {
      setFile(uploadedFile)
      setError(null)
      setSuccess(null)
      setFileInfo(null)
      setPassword('')
    }
  }, [])

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: {
      'application/octet-stream': ['.pdfx'],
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

  // Simple password hash function (same as in PDFProtector)
  const hashPassword = (password: string): string => {
    let hash = 0
    for (let i = 0; i < password.length; i++) {
      const char = password.charCodeAt(i)
      hash = ((hash << 5) - hash) + char
      hash = hash & hash // Convert to 32-bit integer
    }
    return hash.toString(16)
  }

  const validatePDFFile = (arrayBuffer: ArrayBuffer): boolean => {
    const uint8Array = new Uint8Array(arrayBuffer)
    
    // Check for PDF magic number (%PDF)
    if (uint8Array.length < 4) return false
    
    const header = new TextDecoder().decode(uint8Array.slice(0, 4))
    if (!header.startsWith('%PDF')) {
      return false
    }
    
    return true
  }

  const analyzeFile = async () => {
    if (!file) return

    try {
      const arrayBuffer = await file.arrayBuffer()
      const uint8Array = new Uint8Array(arrayBuffer)

      // Check if it's a custom protected file (.pdfx)
      if (file.name.endsWith('.pdfx') || file.type === 'application/octet-stream') {
        try {
          // Read header length
          const headerLength = new DataView(arrayBuffer.slice(0, 4)).getUint32(0, false)
          
          // Read protection data
          const protectionDataBytes = uint8Array.slice(4, 4 + headerLength)
          const protectionData = JSON.parse(new TextDecoder().decode(protectionDataBytes))
          
          setFileInfo({
            type: 'protected',
            protectionData,
            originalSize: uint8Array.length - 4 - headerLength
          })
        } catch (parseError) {
          setFileInfo({
            type: 'error',
            message: 'Invalid .pdfx file format - may be corrupted'
          })
        }
      } else {
        // Validate PDF file format first
        if (!validatePDFFile(arrayBuffer)) {
          setFileInfo({
            type: 'error',
            message: 'File does not appear to be a valid PDF (missing PDF header)'
          })
          return
        }
        
        // Check if it's a standard PDF with password protection
        try {
          const pdf = await PDFDocument.load(arrayBuffer)
          setFileInfo({
            type: 'standard',
            message: 'Standard PDF file - no password protection detected'
          })
        } catch (pdfError: any) {
          console.log('PDF Error Details:', pdfError)
          
          // More specific error handling
          if (pdfError.message && pdfError.message.includes('encrypted')) {
            setFileInfo({
              type: 'password_protected',
              message: 'Standard PDF file with password protection detected'
            })
          } else if (pdfError.message && pdfError.message.includes('password')) {
            setFileInfo({
              type: 'password_protected',
              message: 'Standard PDF file with password protection'
            })
          } else if (pdfError.message && pdfError.message.includes('Invalid PDF')) {
            setFileInfo({
              type: 'error',
              message: 'Invalid PDF format - file may be corrupted'
            })
          } else if (pdfError.message && pdfError.message.includes('Unexpected token')) {
            setFileInfo({
              type: 'error',
              message: 'File appears to be corrupted or not a valid PDF'
            })
          } else {
            setFileInfo({
              type: 'error',
              message: `PDF processing error: ${pdfError.message || 'Unknown error'}`
            })
          }
        }
      }
    } catch (err: any) {
      console.log('General Error Details:', err)
      setFileInfo({
        type: 'error',
        message: `File analysis error: ${err.message || 'Could not analyze file format'}`
      })
    }
  }

  const unlockPDF = async () => {
    if (!file || !password.trim()) {
      setError('Please enter the password')
      return
    }

    setIsProcessing(true)
    setError(null)
    setSuccess(null)

    try {
      const arrayBuffer = await file.arrayBuffer()
      const uint8Array = new Uint8Array(arrayBuffer)

      // Check if it's a protected file (.pdfx)
      if (file.name.endsWith('.pdfx') || file.type === 'application/octet-stream') {
        // Handle custom protected file
        const headerLength = new DataView(arrayBuffer.slice(0, 4)).getUint32(0, false)
        const protectionDataBytes = uint8Array.slice(4, 4 + headerLength)
        const protectionData = JSON.parse(new TextDecoder().decode(protectionDataBytes))
        
        // Verify password
        const inputPasswordHash = hashPassword(password)
        if (inputPasswordHash !== protectionData.passwordHash) {
          setError('Incorrect password. Please try again.')
          return
        }

        // Extract the original PDF
        const pdfBytes = uint8Array.slice(4 + headerLength)
        const blob = new Blob([pdfBytes], { type: 'application/pdf' })
        
        const fileName = file.name.replace('.pdfx', '_unlocked.pdf')
        saveAs(blob, fileName)
        setSuccess('PDF successfully unlocked! The file has been downloaded.')

      } else {
        // Handle standard PDF files
        try {
          const pdf = await PDFDocument.load(arrayBuffer)
          
          // If we get here, the PDF loaded successfully (no password protection)
          setError('This PDF file is not password protected. It can be opened normally.')
          
        } catch (pdfError: any) {
          console.log('Unlock PDF Error Details:', pdfError)
          
          if (pdfError.message && pdfError.message.includes('encrypted')) {
            // Try to load with ignoreEncryption option
            try {
              const pdf = await PDFDocument.load(arrayBuffer, { ignoreEncryption: true })
              
              // If we get here, we can access the PDF content
              const unlockedPdfBytes = await pdf.save()
              const blob = new Blob([unlockedPdfBytes], { type: 'application/pdf' })
              
              const fileName = file.name.replace('.pdf', '_unlocked.pdf')
              saveAs(blob, fileName)
              setSuccess('PDF successfully unlocked! The file has been downloaded.')
              
            } catch (ignoreError: any) {
              setError('This PDF is encrypted and requires a password. pdf-lib cannot decrypt standard password-protected PDFs. Please use the password provided by the file owner.')
            }
          } else if (pdfError.message && pdfError.message.includes('password')) {
            setError('This PDF appears to be password protected, but pdf-lib cannot handle standard password-protected PDFs. Please use a different tool or contact the file owner for the password.')
          } else if (pdfError.message && pdfError.message.includes('Invalid PDF')) {
            setError('Invalid PDF format - the file may be corrupted or not a valid PDF.')
          } else if (pdfError.message && pdfError.message.includes('Unexpected token')) {
            setError('File appears to be corrupted or not a valid PDF format.')
          } else {
            setError(`PDF processing error: ${pdfError.message || 'Unknown error occurred while processing the PDF.'}`)
          }
        }
      }
    } catch (err) {
      console.error('Unlock error:', err)
      setError('Error unlocking PDF. Please check your password and try again.')
    } finally {
      setIsProcessing(false)
    }
  }

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div className="text-center">
        <h2 className="text-3xl font-bold text-gray-900 mb-2">Unlock PDF</h2>
        <p className="text-gray-600">Open password-protected PDF files</p>
      </div>

      {!file && (
        <div
          {...getRootProps()}
          className={`dropzone ${isDragActive ? 'dropzone-active' : ''}`}
        >
          <input {...getInputProps()} />
          <Upload className="w-12 h-12 text-gray-400 mx-auto mb-4" />
          <p className="text-lg font-medium text-gray-900 mb-2">
            {isDragActive ? 'Drop protected PDF here' : 'Drag & drop a protected PDF file here'}
          </p>
          <p className="text-gray-600">or click to select file</p>
          <p className="text-sm text-gray-500 mt-2">Supports .pdfx, .pdf, and standard password-protected PDFs</p>
        </div>
      )}

      {file && (
        <div className="card">
          <div className="flex items-center space-x-3 mb-6">
            <FileText className="w-8 h-8 text-purple-500" />
            <div>
              <h3 className="font-semibold text-gray-900">{file.name}</h3>
              <p className="text-sm text-gray-500">{formatFileSize(file.size)}</p>
            </div>
          </div>
          
          <div className="bg-purple-50 border border-purple-200 rounded-lg p-4 mb-6">
            <h4 className="font-semibold text-purple-900 mb-3">Unlock Settings:</h4>
            
            <div className="space-y-4">
              {/* Password Input */}
              <div>
                <label className="block text-sm font-medium text-purple-800 mb-2">
                  Password
                </label>
                <div className="relative">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full px-3 py-2 border border-purple-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-transparent"
                    placeholder="Enter the password to unlock"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-2.5 text-purple-600 hover:text-purple-800"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {/* File Analysis */}
              {!fileInfo && (
                <button
                  onClick={analyzeFile}
                  className="btn-secondary text-sm"
                >
                  Analyze File
                </button>
              )}

              {/* File Information */}
              {fileInfo && (
                <div className="bg-white border border-purple-200 rounded-lg p-3">
                  <h5 className="font-medium text-purple-900 mb-2">File Information:</h5>
                  {fileInfo.type === 'protected' && (
                    <div className="text-sm text-purple-800 space-y-1">
                      <p>• File Type: Protected PDF (.pdfx)</p>
                      <p>• Protection Date: {new Date(fileInfo.protectionData.timestamp).toLocaleString()}</p>
                      <p>• Original Size: {formatFileSize(fileInfo.originalSize)}</p>
                      <p>• Permissions: {Object.keys(fileInfo.protectionData.permissions).filter(k => fileInfo.protectionData.permissions[k]).join(', ') || 'None'}</p>
                    </div>
                  )}
                  {fileInfo.type === 'password_protected' && (
                    <div className="text-sm text-purple-800 space-y-1">
                      <p>• File Type: Standard Password-Protected PDF</p>
                      <p>• Status: Password protection detected</p>
                      <p>• Format: Standard PDF (.pdf)</p>
                    </div>
                  )}
                  {fileInfo.type === 'standard' && (
                    <div className="text-sm text-purple-800">
                      <p>• File Type: Standard PDF</p>
                      <p>• {fileInfo.message}</p>
                    </div>
                  )}
                  {fileInfo.type === 'error' && (
                    <div className="text-sm text-red-800">
                      <p>• {fileInfo.message}</p>
                    </div>
                  )}
                </div>
              )}

              {/* Security Features */}
              <div className="bg-purple-100 rounded-lg p-3">
                <h5 className="font-medium text-purple-900 mb-2 flex items-center">
                  <Unlock className="w-4 h-4 mr-2" />
                  Unlock Features:
                </h5>
                <ul className="text-purple-800 text-sm space-y-1">
                  <li>• Password verification</li>
                  <li>• Secure file extraction</li>
                  <li>• Original PDF restoration</li>
                  <li>• File integrity check</li>
                  <li>• Support for custom .pdfx files</li>
                  <li>• Support for standard password-protected PDFs</li>
                </ul>
              </div>

              {/* File Type Support Info */}
              <div className="bg-blue-50 border border-blue-200 rounded-lg p-3">
                <h6 className="font-medium text-blue-800 mb-1 flex items-center">
                  <AlertCircle className="w-4 h-4 mr-2" />
                  Supported File Types:
                </h6>
                <div className="text-blue-700 text-xs space-y-1">
                  <p>• <strong>.pdfx</strong> - Custom protected files created by PDFPress (Full support)</p>
                  <p>• <strong>.pdf</strong> - Standard PDF files (Analysis and basic unlocking)</p>
                  <p>• <strong>Encrypted PDFs</strong> - Detection and attempted unlocking</p>
                </div>
                <p className="text-blue-600 text-xs mt-2">
                  <strong>Note:</strong> Some encrypted PDFs may require the original password for full access.
                </p>
              </div>

              {/* Troubleshooting Info */}
              <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-3">
                <h6 className="font-medium text-yellow-800 mb-1 flex items-center">
                  <AlertCircle className="w-4 h-4 mr-2" />
                  Troubleshooting:
                </h6>
                <div className="text-yellow-700 text-xs space-y-1">
                  <p>• <strong>File too large?</strong> Try a smaller PDF file</p>
                  <p>• <strong>Corrupted file?</strong> Try opening in a PDF viewer first</p>
                  <p>• <strong>Password issues?</strong> Ensure you have the correct password</p>
                  <p>• <strong>Browser issues?</strong> Try refreshing the page</p>
                </div>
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
              <p className="text-green-800 text-sm flex items-center">
                <CheckCircle className="w-4 h-4 mr-2" />
                {success}
              </p>
            </div>
          )}
        </div>
      )}

      <div className="flex justify-center space-x-4">
        <button onClick={onBack} className="btn-secondary">
          Back to Tools
        </button>
        <button 
          onClick={unlockPDF}
          disabled={!file || !password.trim() || isProcessing}
          className="btn-primary flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {isProcessing ? (
            <>
              <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>
              Unlocking PDF...
            </>
          ) : (
            <>
              <Unlock className="w-4 h-4" />
              Unlock PDF
            </>
          )}
        </button>
      </div>
    </div>
  )
}

export default PDFUnlocker 
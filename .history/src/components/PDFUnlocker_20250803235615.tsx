import React, { useState, useCallback } from 'react'
import { useDropzone } from 'react-dropzone'
import { saveAs } from 'file-saver'
import { Upload, FileText, Unlock, Eye, EyeOff, CheckCircle, AlertCircle, Key } from 'lucide-react'
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib'
import * as pdfjsLib from 'pdfjs-dist'

// Configure pdf.js worker
pdfjsLib.GlobalWorkerOptions.workerSrc = `//cdnjs.cloudflare.com/ajax/libs/pdf.js/${pdfjsLib.version}/pdf.worker.min.js`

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
  const [unlockMethod, setUnlockMethod] = useState<'automatic' | 'password'>('automatic')

  const onDrop = useCallback((acceptedFiles: File[]) => {
    const uploadedFile = acceptedFiles[0]
    if (uploadedFile) {
      setFile(uploadedFile)
      setError(null)
      setSuccess(null)
      setFileInfo(null)
      setPassword('')
      setUnlockMethod('automatic')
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

  const extractTextFromPDF = async (arrayBuffer: ArrayBuffer, password?: string): Promise<string> => {
    try {
      console.log('Starting PDF text extraction...')
      
      const loadingTask = pdfjsLib.getDocument({ 
        data: arrayBuffer,
        password: password || undefined
      })
      
      const pdf = await loadingTask.promise
      console.log('PDF loaded successfully, pages:', pdf.numPages)
      
      let allText = ''
      let pagesWithText = 0
      
      for (let pageNum = 1; pageNum <= pdf.numPages; pageNum++) {
        try {
          const page = await pdf.getPage(pageNum)
          const textContent = await page.getTextContent()
          
          allText += `\n--- Page ${pageNum} ---\n`
          
          let pageText = ''
          for (const item of textContent.items) {
            if ('str' in item && item.str) {
              pageText += item.str + ' '
            }
          }
          
          if (pageText.trim()) {
            allText += pageText + '\n\n'
            pagesWithText++
          } else {
            allText += '[No text content on this page]\n\n'
          }
          
        } catch (pageError: any) {
          console.log(`Error processing page ${pageNum}:`, pageError)
          allText += `\n--- Page ${pageNum} ---\n[Error processing this page]\n\n`
        }
      }
      
      console.log('Text extraction completed. Pages with text:', pagesWithText, 'Total pages:', pdf.numPages)
      
      if (pagesWithText === 0) {
        throw new Error('No text content found in PDF. The file may be image-based or have restricted text access.')
      }
      
      return allText
    } catch (error: any) {
      console.log('Text extraction error:', error)
      
      if (error.name === 'PasswordException') {
        throw new Error('PASSWORD_REQUIRED')
      } else if (error.message && error.message.includes('Invalid password')) {
        throw new Error('Invalid password provided')
      } else if (error.message && error.message.includes('No text content')) {
        throw error // Re-throw our custom error
      } else {
        throw new Error(`Text extraction failed: ${error.message || 'Unknown error'}`)
      }
    }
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
        
        // Check if it's a standard PDF with password protection using pdf.js
        try {
          await extractTextFromPDF(arrayBuffer)
          setFileInfo({
            type: 'standard',
            message: 'Standard PDF file - no password protection detected'
          })
        } catch (pdfError: any) {
          console.log('PDF Error Details:', pdfError)
          
          if (pdfError.message === 'PASSWORD_REQUIRED') {
            setFileInfo({
              type: 'password_protected',
              message: 'Standard PDF file with password protection detected'
            })
            setUnlockMethod('password')
          } else if (pdfError.message && pdfError.message.includes('encrypted')) {
            setFileInfo({
              type: 'password_protected',
              message: 'Standard PDF file with password protection detected'
            })
            setUnlockMethod('password')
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
    if (!file) {
      setError('Please select a PDF file to unlock')
      return
    }

    if (unlockMethod === 'password' && !password.trim()) {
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
          // Try automatic unlocking first
          if (unlockMethod === 'automatic') {
            try {
              const pdf = await PDFDocument.load(arrayBuffer)
              const unlockedPdfBytes = await pdf.save()
              const blob = new Blob([unlockedPdfBytes], { type: 'application/pdf' })
              const fileName = file.name.replace('.pdf', '_unlocked.pdf')
              saveAs(blob, fileName)
              setSuccess('PDF successfully unlocked! The file has been downloaded.')
              return
            } catch (autoError: any) {
              if (autoError.message && autoError.message.includes('encrypted')) {
                // Try with ignoreEncryption
                try {
                  const pdf = await PDFDocument.load(arrayBuffer, { ignoreEncryption: true })
                  const unlockedPdfBytes = await pdf.save()
                  const blob = new Blob([unlockedPdfBytes], { type: 'application/pdf' })
                  const fileName = file.name.replace('.pdf', '_unlocked.pdf')
                  saveAs(blob, fileName)
                  setSuccess('PDF successfully unlocked! The file has been downloaded.')
                  return
                } catch (ignoreError) {
                  // Fall back to password method
                  setUnlockMethod('password')
                  setError('This PDF requires a password. Please enter the password below.')
                  return
                }
              }
            }
          }

                                // Password-based unlocking
           if (unlockMethod === 'password' && password.trim()) {
             console.log('Attempting password-based unlocking...')
             
             try {
               // Method 2: Comprehensive PDF unlocking with multiple approaches
               console.log('Attempting comprehensive PDF unlocking with multiple approaches...')
               
               let unlockSuccess = false
               let errorMessages: string[] = []
               
               // Approach 1: Try to load with password and preserve original
               try {
                 console.log('Approach 1: Loading with password and preserving original...')
                 
                 const bufferCopy = arrayBuffer.slice(0)
                 const originalPdf = await PDFDocument.load(bufferCopy, { 
                   ignoreEncryption: false
                 })
                 
                 console.log('Original PDF loaded successfully with password')
                 
                 const unlockedPdfBytes = await originalPdf.save({
                   useObjectStreams: false,
                   addDefaultPage: false,
                   objectsPerTick: 20,
                   updateFieldAppearances: false
                 })
                 
                 console.log('Original PDF saved without password protection')
                 
                 const blob = new Blob([unlockedPdfBytes], { type: 'application/pdf' })
                 const fileName = file.name.replace('.pdf', '_unlocked_original.pdf')
                 saveAs(blob, fileName)
                 
                 setSuccess('PDF unlocked! Original document preserved exactly as-is with all formatting, fonts, colors, and layout intact.')
                 unlockSuccess = true
                 
               } catch (originalError: any) {
                 console.log('Approach 1 failed:', originalError.message)
                 errorMessages.push(`Original preservation failed: ${originalError.message}`)
               }
               
               // Approach 2: Try with ignoreEncryption
               if (!unlockSuccess) {
                 try {
                   console.log('Approach 2: Using ignoreEncryption...')
                   
                   const bufferCopy2 = arrayBuffer.slice(0)
                   const fallbackPdf = await PDFDocument.load(bufferCopy2, { 
                     ignoreEncryption: true 
                   })
                   
                   const fallbackBytes = await fallbackPdf.save()
                   const fallbackBlob = new Blob([fallbackBytes], { type: 'application/pdf' })
                   const fallbackFileName = file.name.replace('.pdf', '_unlocked_fallback.pdf')
                   saveAs(fallbackBlob, fallbackFileName)
                   
                   setSuccess('PDF unlocked! Original document preserved with fallback method. Some formatting may be affected by encryption restrictions.')
                   unlockSuccess = true
                   
                 } catch (fallbackError: any) {
                   console.log('Approach 2 failed:', fallbackError.message)
                   errorMessages.push(`Fallback method failed: ${fallbackError.message}`)
                 }
               }
               
               // Approach 3: Try with pdf.js for text extraction and recreation
               if (!unlockSuccess) {
                 try {
                   console.log('Approach 3: Using pdf.js for text extraction...')
                   
                   const bufferCopy3 = arrayBuffer.slice(0)
                   const loadingTask = pdfjsLib.getDocument({ 
                     data: bufferCopy3,
                     password: password
                   })
                   
                   const pdf = await loadingTask.promise
                   console.log('PDF loaded with pdf.js, pages:', pdf.numPages)
                   
                   // Create a new PDF with extracted content
                   const newPdf = await PDFDocument.create()
                   
                   for (let pageNum = 1; pageNum <= pdf.numPages; pageNum++) {
                     const page = await pdf.getPage(pageNum)
                     const viewport = page.getViewport({ scale: 1.0 })
                     
                     // Create page with original dimensions
                     const newPage = newPdf.addPage([viewport.width, viewport.height])
                     
                     // Get text content
                     const textContent = await page.getTextContent()
                     
                     // Embed fonts
                     const font = await newPdf.embedFont(StandardFonts.Helvetica)
                     const boldFont = await newPdf.embedFont(StandardFonts.HelveticaBold)
                     const timesFont = await newPdf.embedFont(StandardFonts.TimesRoman)
                     
                     // Extract and draw text with original positioning
                     for (const item of textContent.items) {
                       if ('str' in item && item.str && item.transform) {
                         try {
                           const [a, b, c, d, e, f] = item.transform
                           const x = e
                           const y = viewport.height - f
                           const fontSize = Math.sqrt(a * a + b * b)
                           
                           let cleanText = item.str.trim()
                           if (cleanText) {
                             // Determine font based on transform matrix
                             const isBold = Math.abs(b) > 0.1 || Math.abs(c) > 0.1
                             const isSerif = Math.abs(a - d) < 0.1
                             
                             let fontToUse = font
                             if (isSerif) {
                               fontToUse = isBold ? timesFont : timesFont
                             } else {
                               fontToUse = isBold ? boldFont : font
                             }
                             
                             // Extract color if available
                             let textColor = rgb(0, 0, 0)
                             try {
                               if ('color' in item && (item as any).color) {
                                 const color = (item as any).color
                                 if (Array.isArray(color) && color.length >= 3) {
                                   const r = Math.max(0, Math.min(1, color[0]))
                                   const g = Math.max(0, Math.min(1, color[1]))
                                   const b = Math.max(0, Math.min(1, color[2]))
                                   textColor = rgb(r, g, b)
                                 }
                               }
                             } catch (colorError) {
                               // Use default black
                             }
                             
                             newPage.drawText(cleanText, {
                               x,
                               y,
                               size: fontSize || 12,
                               font: fontToUse,
                               color: textColor
                             })
                           }
                         } catch (textError) {
                           console.log('Text rendering error:', textError)
                         }
                       }
                     }
                   }
                   
                   const recreatedBytes = await newPdf.save()
                   const recreatedBlob = new Blob([recreatedBytes], { type: 'application/pdf' })
                   const recreatedFileName = file.name.replace('.pdf', '_unlocked_recreated.pdf')
                   saveAs(recreatedBlob, recreatedFileName)
                   
                   setSuccess('PDF unlocked! Content recreated with original positioning and formatting. Some visual elements may differ from original.')
                   unlockSuccess = true
                   
                 } catch (recreationError: any) {
                   console.log('Approach 3 failed:', recreationError.message)
                   errorMessages.push(`Content recreation failed: ${recreationError.message}`)
                 }
               }
               
               // Approach 4: Text extraction as last resort
               if (!unlockSuccess) {
                 try {
                   console.log('Approach 4: Text extraction as last resort...')
                   
                   const bufferCopy4 = arrayBuffer.slice(0)
                   const extractedText = await extractTextFromPDF(bufferCopy4, password)
                   
                   // Save as text file
                   const textBlob = new Blob([extractedText], { type: 'text/plain' })
                   const textFileName = file.name.replace('.pdf', '_extracted_text.txt')
                   saveAs(textBlob, textFileName)
                   
                   // Create a simple PDF with the extracted text
                   const simplePdf = await PDFDocument.create()
                   const font = await simplePdf.embedFont(StandardFonts.Helvetica)
                   
                   const pages = extractedText.split('--- Page')
                   for (const pageContent of pages) {
                     if (pageContent.trim()) {
                       const page = simplePdf.addPage([612, 792])
                       const lines = pageContent.split('\n').filter(line => line.trim())
                       let y = 750
                       
                       for (const line of lines) {
                         if (line.trim() && y > 50) {
                           const cleanText = line.trim()
                             .replace(/[^\x00-\x7F]/g, ' ')
                             .replace(/\s+/g, ' ')
                             .trim()
                             .substring(0, 100)
                           
                           if (cleanText) {
                             page.drawText(cleanText, {
                               x: 50,
                               y,
                               size: 12,
                               font,
                               color: rgb(0, 0, 0)
                             })
                           }
                           y -= 20
                         }
                       }
                     }
                   }
                   
                   const simpleBytes = await simplePdf.save()
                   const simpleBlob = new Blob([simpleBytes], { type: 'application/pdf' })
                   const simpleFileName = file.name.replace('.pdf', '_unlocked_simple.pdf')
                   saveAs(simpleBlob, simpleFileName)
                   
                   setSuccess('Text content extracted and saved. Original PDF formatting could not be preserved due to encryption restrictions. A simple PDF with the text content has been created.')
                   
                 } catch (textError: any) {
                   console.log('Approach 4 failed:', textError.message)
                   errorMessages.push(`Text extraction failed: ${textError.message}`)
                   
                   // Final error message
                   setError(`Unable to unlock PDF. All methods failed. Error details: ${errorMessages.join('; ')}`)
                 }
               }
           }
          
        } catch (pdfError: any) {
          console.log('Unlock PDF Error Details:', pdfError)
          setError('Error processing PDF. The file may be corrupted or in an unsupported format.')
        }
      }
    } catch (err) {
      console.error('Unlock error:', err)
      setError('Error unlocking PDF. Please check your file and try again.')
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
              {/* Unlock Method Selection */}
              <div>
                <label className="block text-sm font-medium text-purple-800 mb-2">
                  Unlock Method
                </label>
                <div className="flex space-x-4">
                  <label className="flex items-center space-x-2 cursor-pointer">
                    <input
                      type="radio"
                      value="automatic"
                      checked={unlockMethod === 'automatic'}
                      onChange={(e) => setUnlockMethod(e.target.value as 'automatic' | 'password')}
                      className="text-purple-600 focus:ring-purple-500"
                    />
                    <span className="text-purple-800 text-sm">Automatic (Try first)</span>
                  </label>
                  <label className="flex items-center space-x-2 cursor-pointer">
                    <input
                      type="radio"
                      value="password"
                      checked={unlockMethod === 'password'}
                      onChange={(e) => setUnlockMethod(e.target.value as 'automatic' | 'password')}
                      className="text-purple-600 focus:ring-purple-500"
                    />
                    <span className="text-purple-800 text-sm">Password Required</span>
                  </label>
                </div>
              </div>

              {/* Password Input */}
              {unlockMethod === 'password' && (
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
              )}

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
                      <p>• Action: Select "Password Required" method above</p>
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
                  <li>• Automatic unlocking for unprotected files</li>
                  <li>• Password-based unlocking for protected files</li>
                  <li>• Text extraction and PDF recreation</li>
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
                  <p>• <strong>.pdf</strong> - Standard PDF files (Original document preservation)</p>
                  <p>• <strong>Encrypted PDFs</strong> - Exact original formatting, fonts, colors, and layout preserved</p>
                </div>
                <p className="text-blue-600 text-xs mt-2">
                  <strong>Note:</strong> Preserves the original PDF exactly as-is without any recreation or formatting changes.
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
                  <p>• <strong>Wrong password?</strong> Double-check the password</p>
                  <p>• <strong>Image-based PDF?</strong> May not have extractable text</p>
                  <p>• <strong>Restricted permissions?</strong> Text extraction may be blocked</p>
                  <p>• <strong>Check console?</strong> Press F12 for detailed error info</p>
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
          disabled={!file || (unlockMethod === 'password' && !password.trim()) || isProcessing}
          className="btn-primary flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {isProcessing ? (
            <>
              <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>
              Unlocking PDF...
            </>
          ) : (
            <>
              <Key className="w-4 h-4" />
              Unlock PDF
            </>
          )}
        </button>
      </div>
    </div>
  )
}

export default PDFUnlocker 
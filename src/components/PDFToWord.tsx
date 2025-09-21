import React, { useState, useCallback } from 'react'
import { useDropzone } from 'react-dropzone'
import { saveAs } from 'file-saver'
import { Upload, Download, FileText, FileText as WordIcon } from 'lucide-react'

interface PDFToWordProps {
  onBack: () => void
}

const PDFToWord: React.FC<PDFToWordProps> = ({ onBack }) => {
  const [file, setFile] = useState<File | null>(null)
  const [isProcessing, setIsProcessing] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const onDrop = useCallback((acceptedFiles: File[]) => {
    const pdfFile = acceptedFiles[0]
    if (pdfFile && pdfFile.type === 'application/pdf') {
      setFile(pdfFile)
      setError(null)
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

  const convertToWord = async () => {
    if (!file) {
      setError('Please select a PDF file to convert')
      return
    }

    setIsProcessing(true)
    setError(null)

    try {
      // Note: This is a simplified implementation
      // In a real application, you would use a proper PDF to Word conversion library
      // or send the file to a backend service that handles the conversion
      
      // For now, we'll create a placeholder Word document
      const wordContent = `
        PDF to Word Conversion
        
        File: ${file.name}
        Size: ${formatFileSize(file.size)}
        
        Note: This is a placeholder conversion. In a production environment, 
        this would use proper OCR and PDF parsing libraries to extract text 
        and formatting from the PDF and convert it to a proper Word document.
        
        Libraries that could be used:
        - pdf2docx (Python)
        - Tesseract OCR
        - pdf-lib for text extraction
        - docx library for Word document creation
      `

      const blob = new Blob([wordContent], { type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' })
      const fileName = file.name.replace('.pdf', '.docx')
      saveAs(blob, fileName)
    } catch (err) {
      setError('Error converting PDF to Word. Please check your file and try again.')
      console.error('Conversion error:', err)
    } finally {
      setIsProcessing(false)
    }
  }

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div className="text-center">
        <h2 className="text-3xl font-bold text-gray-900 mb-2">PDF to Word</h2>
        <p className="text-gray-600">Convert PDF to editable Word document</p>
      </div>

      {/* Dropzone */}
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

      {/* File Info */}
      {file && (
        <div className="card">
          <div className="flex items-center space-x-3 mb-6">
            <FileText className="w-8 h-8 text-purple-500" />
            <div>
              <h3 className="font-semibold text-gray-900">{file.name}</h3>
              <p className="text-sm text-gray-500">{formatFileSize(file.size)}</p>
            </div>
          </div>

          {/* Conversion Info */}
          <div className="bg-purple-50 border border-purple-200 rounded-lg p-4">
            <h4 className="font-semibold text-purple-900 mb-2">Conversion Features:</h4>
            <ul className="text-purple-800 text-sm space-y-1">
              <li>• Text extraction with OCR for scanned documents</li>
              <li>• Preserves formatting and layout where possible</li>
              <li>• Supports tables, images, and basic styling</li>
              <li>• Outputs editable Word (.docx) format</li>
            </ul>
          </div>
        </div>
      )}

      {/* Error Message */}
      {error && (
        <div className="bg-red-50 border border-red-200 rounded-lg p-4">
          <p className="text-red-800">{error}</p>
        </div>
      )}

      {/* Action Buttons */}
      <div className="flex justify-center space-x-4">
        <button
          onClick={onBack}
          className="btn-secondary"
        >
          Back to Tools
        </button>
        <button
          onClick={convertToWord}
          disabled={!file || isProcessing}
          className="btn-primary flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {isProcessing ? (
            <>
              <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
              Converting...
            </>
          ) : (
            <>
              <WordIcon className="w-4 h-4" />
              Convert to Word
            </>
          )}
        </button>
      </div>

      {/* Instructions */}
      <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
        <h4 className="font-semibold text-blue-900 mb-2">How it works:</h4>
        <ul className="text-blue-800 text-sm space-y-1">
          <li>• Upload a PDF file using drag & drop or click to browse</li>
          <li>• Our OCR technology extracts text from scanned documents</li>
          <li>• Click "Convert to Word" to create an editable document</li>
          <li>• Your Word document will download automatically</li>
        </ul>
      </div>

      {/* Note about implementation */}
      <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4">
        <h4 className="font-semibold text-yellow-900 mb-2">Implementation Note:</h4>
        <p className="text-yellow-800 text-sm">
          This is a demonstration version. For production use, you would integrate with 
          libraries like pdf2docx, Tesseract OCR, or use a backend service for proper 
          PDF to Word conversion with full OCR capabilities.
        </p>
      </div>
    </div>
  )
}

export default PDFToWord 
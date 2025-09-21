import React, { useState, useCallback } from 'react'
import { useDropzone } from 'react-dropzone'
import { PDFDocument, rgb, StandardFonts } from 'pdf-lib'
import { saveAs } from 'file-saver'
import { Upload, Download, FileText, Edit3, Type, Image as ImageIcon } from 'lucide-react'

interface PDFEditorProps {
  onBack: () => void
}

const PDFEditor: React.FC<PDFEditorProps> = ({ onBack }) => {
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

  const editPDF = async () => {
    if (!file) {
      setError('Please select a PDF file to edit')
      return
    }

    setIsProcessing(true)
    setError(null)

    try {
      const arrayBuffer = await file.arrayBuffer()
      const pdf = await PDFDocument.load(arrayBuffer)
      const pages = pdf.getPages()

      // For demonstration, we'll add some sample text to the first page
      if (pages.length > 0) {
        const firstPage = pages[0]
        const { width, height } = firstPage.getSize()
        
        const font = await pdf.embedFont(StandardFonts.Helvetica)
        
        // Add a sample text overlay
        firstPage.drawText('Edited with PDFPress', {
          x: 50,
          y: height - 50,
          size: 16,
          font,
          color: rgb(0.2, 0.2, 0.2)
        })
      }

      const editedPdfBytes = await pdf.save()
      const blob = new Blob([editedPdfBytes], { type: 'application/pdf' })
      
      const fileName = file.name.replace('.pdf', '') + '_edited.pdf'
      saveAs(blob, fileName)
    } catch (err) {
      setError('Error editing PDF. Please check your file and try again.')
      console.error('Edit error:', err)
    } finally {
      setIsProcessing(false)
    }
  }

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div className="text-center">
        <h2 className="text-3xl font-bold text-gray-900 mb-2">Edit PDF</h2>
        <p className="text-gray-600">Edit text, images, and content in your PDF</p>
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
            <FileText className="w-8 h-8 text-teal-500" />
            <div>
              <h3 className="font-semibold text-gray-900">{file.name}</h3>
              <p className="text-sm text-gray-500">{formatFileSize(file.size)}</p>
            </div>
          </div>

          {/* Edit Options */}
          <div className="space-y-4">
            <div className="bg-teal-50 border border-teal-200 rounded-lg p-4">
              <h4 className="font-semibold text-teal-900 mb-2">Edit Features:</h4>
              <ul className="text-teal-800 text-sm space-y-1">
                <li>• Add or modify text content</li>
                <li>• Insert images and graphics</li>
                <li>• Change fonts and formatting</li>
                <li>• Reposition elements</li>
              </ul>
            </div>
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
          onClick={editPDF}
          disabled={!file || isProcessing}
          className="btn-primary flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {isProcessing ? (
            <>
              <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
              Editing...
            </>
          ) : (
            <>
              <Edit3 className="w-4 h-4" />
              Edit PDF
            </>
          )}
        </button>
      </div>

      {/* Instructions */}
      <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
        <h4 className="font-semibold text-blue-900 mb-2">How it works:</h4>
        <ul className="text-blue-800 text-sm space-y-1">
          <li>• Upload a PDF file using drag & drop or click to browse</li>
          <li>• Use the editing tools to modify content</li>
          <li>• Add text, images, or other elements</li>
          <li>• Click "Edit PDF" to save your changes</li>
          <li>• Your edited PDF will download automatically</li>
        </ul>
      </div>
    </div>
  )
}

export default PDFEditor 
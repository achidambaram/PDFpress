import React, { useState, useCallback } from 'react'
import { useDropzone } from 'react-dropzone'
import { Upload, FileText, Search } from 'lucide-react'

interface PDFOCRProps {
  onBack: () => void
}

const PDFOCR: React.FC<PDFOCRProps> = ({ onBack }) => {
  const [file, setFile] = useState<File | null>(null)

  const onDrop = useCallback((acceptedFiles: File[]) => {
    const pdfFile = acceptedFiles[0]
    if (pdfFile && pdfFile.type === 'application/pdf') {
      setFile(pdfFile)
    }
  }, [])

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: {
      'application/pdf': ['.pdf']
    },
    multiple: false
  })

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div className="text-center">
        <h2 className="text-3xl font-bold text-gray-900 mb-2">PDF OCR</h2>
        <p className="text-gray-600">Make scanned PDFs searchable with OCR</p>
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
            <FileText className="w-8 h-8 text-lime-500" />
            <div>
              <h3 className="font-semibold text-gray-900">{file.name}</h3>
            </div>
          </div>
          <div className="bg-lime-50 border border-lime-200 rounded-lg p-4">
            <h4 className="font-semibold text-lime-900 mb-2">OCR Features:</h4>
            <ul className="text-lime-800 text-sm space-y-1">
              <li>• Extract text from scanned documents</li>
              <li>• Make PDFs searchable</li>
              <li>• Support for multiple languages</li>
            </ul>
          </div>
        </div>
      )}

      <div className="flex justify-center space-x-4">
        <button onClick={onBack} className="btn-secondary">
          Back to Tools
        </button>
        <button className="btn-primary flex items-center gap-2">
          <Search className="w-4 h-4" />
          Process OCR
        </button>
      </div>
    </div>
  )
}

export default PDFOCR 
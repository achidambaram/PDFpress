import React, { useState, useCallback } from 'react'
import { useDropzone } from 'react-dropzone'
import { Upload, FileText, Plus } from 'lucide-react'

interface PDFCreatorProps {
  onBack: () => void
}

const PDFCreator: React.FC<PDFCreatorProps> = ({ onBack }) => {
  const [file, setFile] = useState<File | null>(null)

  const onDrop = useCallback((acceptedFiles: File[]) => {
    const file = acceptedFiles[0]
    if (file) {
      setFile(file)
    }
  }, [])

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: {
      'image/*': ['.jpg', '.jpeg', '.png', '.gif'],
      'text/*': ['.txt', '.doc', '.docx']
    },
    multiple: false
  })

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div className="text-center">
        <h2 className="text-3xl font-bold text-gray-900 mb-2">Create PDF</h2>
        <p className="text-gray-600">Create PDFs from text, images, or web pages</p>
      </div>

      {!file && (
        <div
          {...getRootProps()}
          className={`dropzone ${isDragActive ? 'dropzone-active' : ''}`}
        >
          <input {...getInputProps()} />
          <Upload className="w-12 h-12 text-gray-400 mx-auto mb-4" />
          <p className="text-lg font-medium text-gray-900 mb-2">
            {isDragActive ? 'Drop files here' : 'Drag & drop files here'}
          </p>
          <p className="text-gray-600">or click to select files</p>
        </div>
      )}

      {file && (
        <div className="card">
          <div className="flex items-center space-x-3 mb-6">
            <FileText className="w-8 h-8 text-violet-500" />
            <div>
              <h3 className="font-semibold text-gray-900">{file.name}</h3>
            </div>
          </div>
          <div className="bg-violet-50 border border-violet-200 rounded-lg p-4">
            <h4 className="font-semibold text-violet-900 mb-2">Creation Features:</h4>
            <ul className="text-violet-800 text-sm space-y-1">
              <li>• Convert images to PDF</li>
              <li>• Convert text files to PDF</li>
              <li>• Create PDFs from web pages</li>
              <li>• Generate blank PDFs</li>
            </ul>
          </div>
        </div>
      )}

      <div className="flex justify-center space-x-4">
        <button onClick={onBack} className="btn-secondary">
          Back to Tools
        </button>
        <button className="btn-primary flex items-center gap-2">
          <Plus className="w-4 h-4" />
          Create PDF
        </button>
      </div>
    </div>
  )
}

export default PDFCreator 
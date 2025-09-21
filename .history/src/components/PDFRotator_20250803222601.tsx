import React, { useState, useCallback } from 'react'
import { useDropzone } from 'react-dropzone'
import { PDFDocument } from 'pdf-lib'
import { saveAs } from 'file-saver'
import { Upload, FileText, RotateCw, Download } from 'lucide-react'

interface PDFRotatorProps {
  onBack: () => void
}

type RotationAngle = 90 | 180 | 270

const PDFRotator: React.FC<PDFRotatorProps> = ({ onBack }) => {
  const [file, setFile] = useState<File | null>(null)
  const [rotationAngle, setRotationAngle] = useState<RotationAngle>(90)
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

  const rotatePDF = async () => {
    if (!file) {
      setError('Please select a PDF file to rotate')
      return
    }

    setIsProcessing(true)
    setError(null)

    try {
      const arrayBuffer = await file.arrayBuffer()
      const pdf = await PDFDocument.load(arrayBuffer)
      const pages = pdf.getPages()

      // Rotate all pages by the selected angle
      pages.forEach(page => {
        const { width, height } = page.getSize()
        
        // Set the rotation for the page
        page.setRotation({ angle: rotationAngle, type: 'degrees' })
      })

      const rotatedPdfBytes = await pdf.save()
      const blob = new Blob([rotatedPdfBytes], { type: 'application/pdf' })
      
      const fileName = file.name.replace('.pdf', '') + `_rotated_${rotationAngle}deg.pdf`
      saveAs(blob, fileName)
    } catch (err) {
      setError('Error rotating PDF. Please check your file and try again.')
      console.error('Rotation error:', err)
    } finally {
      setIsProcessing(false)
    }
  }

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div className="text-center">
        <h2 className="text-3xl font-bold text-gray-900 mb-2">Rotate PDF</h2>
        <p className="text-gray-600">Rotate pages 90°, 180°, or 270°</p>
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
            <FileText className="w-8 h-8 text-pink-500" />
            <div>
              <h3 className="font-semibold text-gray-900">{file.name}</h3>
              <p className="text-sm text-gray-500">{formatFileSize(file.size)}</p>
            </div>
          </div>
          
          <div className="bg-pink-50 border border-pink-200 rounded-lg p-4 mb-6">
            <h4 className="font-semibold text-pink-900 mb-3">Rotation Options:</h4>
            <div className="space-y-2">
              <label className="flex items-center space-x-2 cursor-pointer">
                <input
                  type="radio"
                  name="rotation"
                  value={90}
                  checked={rotationAngle === 90}
                  onChange={(e) => setRotationAngle(Number(e.target.value) as RotationAngle)}
                  className="text-pink-600 focus:ring-pink-500"
                />
                <span className="text-pink-800">Rotate 90° clockwise</span>
              </label>
              <label className="flex items-center space-x-2 cursor-pointer">
                <input
                  type="radio"
                  name="rotation"
                  value={180}
                  checked={rotationAngle === 180}
                  onChange={(e) => setRotationAngle(Number(e.target.value) as RotationAngle)}
                  className="text-pink-600 focus:ring-pink-500"
                />
                <span className="text-pink-800">Rotate 180°</span>
              </label>
              <label className="flex items-center space-x-2 cursor-pointer">
                <input
                  type="radio"
                  name="rotation"
                  value={270}
                  checked={rotationAngle === 270}
                  onChange={(e) => setRotationAngle(Number(e.target.value) as RotationAngle)}
                  className="text-pink-600 focus:ring-pink-500"
                />
                <span className="text-pink-800">Rotate 90° counter-clockwise</span>
              </label>
            </div>
          </div>

          {error && (
            <div className="bg-red-50 border border-red-200 rounded-lg p-4 mb-4">
              <p className="text-red-800 text-sm">{error}</p>
            </div>
          )}
        </div>
      )}

      <div className="flex justify-center space-x-4">
        <button onClick={onBack} className="btn-secondary">
          Back to Tools
        </button>
        <button 
          onClick={rotatePDF}
          disabled={!file || isProcessing}
          className="btn-primary flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {isProcessing ? (
            <>
              <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>
              Processing...
            </>
          ) : (
            <>
              <RotateCw className="w-4 h-4" />
              Rotate PDF
            </>
          )}
        </button>
      </div>
    </div>
  )
}

export default PDFRotator 
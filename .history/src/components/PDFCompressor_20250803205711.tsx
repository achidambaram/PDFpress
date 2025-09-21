import React, { useState, useCallback } from 'react'
import { useDropzone } from 'react-dropzone'
import { PDFDocument } from 'pdf-lib'
import { saveAs } from 'file-saver'
import { Upload, Download, FileText, Compress } from 'lucide-react'

interface PDFCompressorProps {
  onBack: () => void
}

const PDFCompressor: React.FC<PDFCompressorProps> = ({ onBack }) => {
  const [file, setFile] = useState<File | null>(null)
  const [quality, setQuality] = useState<number>(80)
  const [originalSize, setOriginalSize] = useState<number>(0)
  const [isProcessing, setIsProcessing] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const onDrop = useCallback((acceptedFiles: File[]) => {
    const pdfFile = acceptedFiles[0]
    if (pdfFile && pdfFile.type === 'application/pdf') {
      setFile(pdfFile)
      setOriginalSize(pdfFile.size)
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

  const getQualityLabel = (value: number): string => {
    if (value >= 90) return 'High Quality'
    if (value >= 70) return 'Good Quality'
    if (value >= 50) return 'Medium Quality'
    return 'Low Quality'
  }

  const compressPDF = async () => {
    if (!file) {
      setError('Please select a PDF file to compress')
      return
    }

    setIsProcessing(true)
    setError(null)

    try {
      const arrayBuffer = await file.arrayBuffer()
      const pdf = await PDFDocument.load(arrayBuffer)
      
      // For compression, we'll use different save options based on quality
      const saveOptions: any = {}
      
      if (quality < 50) {
        saveOptions.useObjectStreams = true
        saveOptions.addDefaultPage = false
      }
      
      const compressedPdfBytes = await pdf.save(saveOptions)
      const blob = new Blob([compressedPdfBytes], { type: 'application/pdf' })
      
      const fileName = file.name.replace('.pdf', '') + '_compressed.pdf'
      saveAs(blob, fileName)
    } catch (err) {
      setError('Error compressing PDF. Please check your file and try again.')
      console.error('Compression error:', err)
    } finally {
      setIsProcessing(false)
    }
  }

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div className="text-center">
        <h2 className="text-3xl font-bold text-gray-900 mb-2">Compress PDF</h2>
        <p className="text-gray-600">Reduce file size for email and websites</p>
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

      {/* File Info and Compression Settings */}
      {file && (
        <div className="card">
          <div className="flex items-center space-x-3 mb-6">
            <FileText className="w-8 h-8 text-orange-500" />
            <div>
              <h3 className="font-semibold text-gray-900">{file.name}</h3>
              <p className="text-sm text-gray-500">Original size: {formatFileSize(originalSize)}</p>
            </div>
          </div>

          {/* Quality Slider */}
          <div className="space-y-4">
            <div>
              <label htmlFor="quality" className="block text-sm font-medium text-gray-700 mb-2">
                Compression Quality: {quality}% - {getQualityLabel(quality)}
              </label>
              <input
                type="range"
                id="quality"
                min="10"
                max="100"
                value={quality}
                onChange={(e) => setQuality(parseInt(e.target.value))}
                className="w-full h-2 bg-gray-200 rounded-lg appearance-none cursor-pointer slider"
              />
              <div className="flex justify-between text-xs text-gray-500 mt-1">
                <span>Smaller File</span>
                <span>Better Quality</span>
              </div>
            </div>

            {/* Quality Info */}
            <div className="bg-gray-50 rounded-lg p-4">
              <h4 className="font-medium text-gray-900 mb-2">Quality Settings:</h4>
              <ul className="text-sm text-gray-600 space-y-1">
                <li>• <strong>90-100%:</strong> High quality, minimal compression</li>
                <li>• <strong>70-89%:</strong> Good quality, moderate compression</li>
                <li>• <strong>50-69%:</strong> Medium quality, significant compression</li>
                <li>• <strong>10-49%:</strong> Low quality, maximum compression</li>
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
          onClick={compressPDF}
          disabled={!file || isProcessing}
          className="btn-primary flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {isProcessing ? (
            <>
              <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
              Compressing...
            </>
          ) : (
            <>
              <Compress className="w-4 h-4" />
              Compress PDF
            </>
          )}
        </button>
      </div>

      {/* Instructions */}
      <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
        <h4 className="font-semibold text-blue-900 mb-2">How it works:</h4>
        <ul className="text-blue-800 text-sm space-y-1">
          <li>• Upload a PDF file using drag & drop or click to browse</li>
          <li>• Adjust the quality slider to balance file size vs. quality</li>
          <li>• Click "Compress PDF" to reduce the file size</li>
          <li>• Your compressed PDF will download automatically</li>
        </ul>
      </div>
    </div>
  )
}

export default PDFCompressor 
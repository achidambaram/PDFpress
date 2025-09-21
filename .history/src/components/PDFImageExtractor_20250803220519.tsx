import React, { useState, useCallback } from 'react'
import { useDropzone } from 'react-dropzone'
import { PDFDocument } from 'pdf-lib'
import { saveAs } from 'file-saver'
import { Upload, Download, FileText, Image as ImageIcon } from 'lucide-react'
import * as pdfjsLib from 'pdfjs-dist'

interface ExtractedImage {
  id: string
  data: Uint8Array
  format: string
  width: number
  height: number
  fileName: string
}

interface PDFImageExtractorProps {
  onBack: () => void
}

const PDFImageExtractor: React.FC<PDFImageExtractorProps> = ({ onBack }) => {
  const [file, setFile] = useState<File | null>(null)
  const [extractedImages, setExtractedImages] = useState<ExtractedImage[]>([])
  const [isProcessing, setIsProcessing] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const onDrop = useCallback((acceptedFiles: File[]) => {
    const pdfFile = acceptedFiles[0]
    if (pdfFile && pdfFile.type === 'application/pdf') {
      setFile(pdfFile)
      setExtractedImages([])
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

  const extractImages = async () => {
    if (!file) {
      setError('Please select a PDF file to extract images from')
      return
    }

    setIsProcessing(true)
    setError(null)

    try {
      const arrayBuffer = await file.arrayBuffer()
      const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise
      
      const images: ExtractedImage[] = []
      let imageIndex = 0

      // Iterate through all pages
      for (let pageNum = 1; pageNum <= pdf.numPages; pageNum++) {
        const page = await pdf.getPage(pageNum)
        const operatorList = await page.getOperatorList()
        
        // Extract images from the page
        for (let i = 0; i < operatorList.fnArray.length; i++) {
          if (operatorList.fnArray[i] === pdfjsLib.OPS.paintImageXObject) {
            const imageName = operatorList.argsArray[i][0]
            
            try {
              // Get the image object
              const image = await page.objs.get(imageName)
              if (image && image.data) {
                const imageData = new Uint8Array(image.data)
                const format = image.format || 'png'
                const width = image.width || 0
                const height = image.height || 0
                
                // Determine file extension based on format
                let fileExtension = 'png'
                if (format === 'JPEG' || format === 'jpg') {
                  fileExtension = 'jpg'
                } else if (format === 'JPEG2000' || format === 'jpx') {
                  fileExtension = 'jpx'
                } else if (format === 'TIFF' || format === 'tiff') {
                  fileExtension = 'tiff'
                }
                
                images.push({
                  id: `image_${imageIndex}`,
                  data: imageData,
                  format: fileExtension,
                  width,
                  height,
                  fileName: `extracted_image_${pageNum}_${imageIndex + 1}.${fileExtension}`
                })
                imageIndex++
              }
            } catch (imgError) {
              console.warn('Could not extract image:', imgError)
            }
          }
        }
      }

      setExtractedImages(images)
      
      if (images.length === 0) {
        setError('No images found in this PDF file. Try a PDF that contains embedded images.')
      } else {
        setError(null)
      }
      
    } catch (err) {
      setError('Error extracting images. Please check your file and try again.')
      console.error('Extraction error:', err)
    } finally {
      setIsProcessing(false)
    }
  }

  const downloadImage = (image: ExtractedImage) => {
    const blob = new Blob([image.data], { type: `image/${image.format}` })
    saveAs(blob, image.fileName)
  }

  const downloadAllImages = () => {
    extractedImages.forEach((image, index) => {
      setTimeout(() => {
        downloadImage(image)
      }, index * 100) // Stagger downloads
    })
  }

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div className="text-center">
        <h2 className="text-3xl font-bold text-gray-900 mb-2">Extract Images from PDF</h2>
        <p className="text-gray-600">Pull out embedded JPG/PNG images from your PDF</p>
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
            <FileText className="w-8 h-8 text-indigo-500" />
            <div>
              <h3 className="font-semibold text-gray-900">{file.name}</h3>
              <p className="text-sm text-gray-500">{formatFileSize(file.size)}</p>
            </div>
          </div>

          {/* Extract Button */}
          <button
            onClick={extractImages}
            disabled={isProcessing}
            className="btn-primary flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {isProcessing ? (
              <>
                <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                Extracting Images...
              </>
            ) : (
              <>
                <ImageIcon className="w-4 h-4" />
                Extract Images
              </>
            )}
          </button>
        </div>
      )}

      {/* Extracted Images */}
      {extractedImages.length > 0 && (
        <div className="card">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-lg font-semibold text-gray-900">
              Extracted Images ({extractedImages.length})
            </h3>
            <button
              onClick={downloadAllImages}
              className="btn-primary flex items-center gap-2"
            >
              <Download className="w-4 h-4" />
              Download All
            </button>
          </div>
          
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {extractedImages.map((image) => (
              <div
                key={image.id}
                className="border border-gray-200 rounded-lg p-4 bg-gray-50"
              >
                <div className="flex items-center space-x-3 mb-3">
                  <ImageIcon className="w-5 h-5 text-indigo-500" />
                  <div className="flex-1">
                    <p className="font-medium text-gray-900 text-sm truncate">
                      {image.fileName}
                    </p>
                    <p className="text-xs text-gray-500">
                      {image.width} × {image.height} • {image.format.toUpperCase()}
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => downloadImage(image)}
                  className="w-full btn-secondary text-sm"
                >
                  Download
                </button>
              </div>
            ))}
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
      </div>

      {/* Instructions */}
      <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
        <h4 className="font-semibold text-blue-900 mb-2">How it works:</h4>
        <ul className="text-blue-800 text-sm space-y-1">
          <li>• Upload a PDF file using drag & drop or click to browse</li>
          <li>• Click "Extract Images" to scan for embedded images</li>
          <li>• View all extracted images with their details</li>
          <li>• Download individual images or all at once</li>
          <li>• Supports JPG, PNG, and other common image formats</li>
        </ul>
        <div className="mt-3 p-2 bg-yellow-50 border border-yellow-200 rounded">
          <p className="text-yellow-800 text-xs">
            <strong>Note:</strong> This is a demonstration version. For production use, integrate with pdf.js or a backend service for full image extraction capabilities.
          </p>
        </div>
      </div>
    </div>
  )
}

export default PDFImageExtractor 
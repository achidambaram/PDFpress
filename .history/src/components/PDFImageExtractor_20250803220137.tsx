import React, { useState, useCallback } from 'react'
import { useDropzone } from 'react-dropzone'
import { PDFDocument } from 'pdf-lib'
import { saveAs } from 'file-saver'
import { Upload, Download, FileText, Image as ImageIcon } from 'lucide-react'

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
      const pdf = await PDFDocument.load(arrayBuffer)
      
      const images: ExtractedImage[] = []
      let imageIndex = 0
      
      // Get the PDF context to access embedded resources
      const context = pdf.context
      
      // Try to extract images from the PDF's XObject resources
      try {
        const catalog = context.lookup(context.trailerInfo.Root)
        const pages = context.lookup(catalog.Pages)
        const pageRefs = context.lookup(pages.Kids)
        
        for (const pageRef of pageRefs) {
          const page = context.lookup(pageRef)
          const resources = context.lookup(page.Resources)
          
          if (resources && resources.XObject) {
            const xObjects = context.lookup(resources.XObject)
            
            for (const [name, xObjectRef] of Object.entries(xObjects)) {
              try {
                const xObject = context.lookup(xObjectRef)
                if (xObject.Subtype === 'Image') {
                  const imageData = xObject.getBytes()
                  const format = xObject.Filter || 'png'
                  const width = xObject.Width || 0
                  const height = xObject.Height || 0
                  
                  images.push({
                    id: `image_${imageIndex}`,
                    data: imageData,
                    format: format.toLowerCase(),
                    width,
                    height,
                    fileName: `extracted_image_${imageIndex + 1}.${format.toLowerCase()}`
                  })
                  imageIndex++
                }
              } catch (imgError) {
                console.warn('Could not extract image:', imgError)
              }
            }
          }
        }
      } catch (contextError) {
        console.warn('Could not access PDF context:', contextError)
      }

      setExtractedImages(images)
      
      if (images.length === 0) {
        setError('No images found in this PDF file. Try a PDF that contains embedded images.')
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
      </div>
    </div>
  )
}

export default PDFImageExtractor 
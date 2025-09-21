import React, { useState, useCallback, useRef } from 'react'
import { useDropzone } from 'react-dropzone'
import { PDFDocument } from 'pdf-lib'
import { saveAs } from 'file-saver'
import { Upload, Download, FileText, Move, GripVertical, Eye, ArrowUp, ArrowDown, Trash2 } from 'lucide-react'
import * as pdfjsLib from 'pdfjs-dist'

// Configure pdf.js worker
pdfjsLib.GlobalWorkerOptions.workerSrc = `//cdnjs.cloudflare.com/ajax/libs/pdf.js/${pdfjsLib.version}/pdf.worker.min.js`

interface PDFReorderProps {
  onBack: () => void
}

interface PageThumbnail {
  id: number
  pageNumber: number
  imageUrl: string
  width: number
  height: number
}

const PDFReorder: React.FC<PDFReorderProps> = ({ onBack }) => {
  const [file, setFile] = useState<File | null>(null)
  const [isProcessing, setIsProcessing] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [pageThumbnails, setPageThumbnails] = useState<PageThumbnail[]>([])
  const [draggedPage, setDraggedPage] = useState<PageThumbnail | null>(null)
  const [dragOverPage, setDragOverPage] = useState<number | null>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)

  const onDrop = useCallback((acceptedFiles: File[]) => {
    const pdfFile = acceptedFiles[0]
    if (pdfFile && pdfFile.type === 'application/pdf') {
      setFile(pdfFile)
      setError(null)
      setPageThumbnails([])
      generateThumbnails(pdfFile)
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

  const generateThumbnails = async (pdfFile: File) => {
    try {
      const arrayBuffer = await pdfFile.arrayBuffer()
      const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise
      const numPages = pdf.numPages
      
      const thumbnails: PageThumbnail[] = []
      
      for (let pageNum = 1; pageNum <= numPages; pageNum++) {
        const page = await pdf.getPage(pageNum)
        const viewport = page.getViewport({ scale: 0.3 }) // Scale for thumbnails
        
        const canvas = document.createElement('canvas')
        const context = canvas.getContext('2d')
        
        if (context) {
          canvas.width = viewport.width
          canvas.height = viewport.height
          
          await page.render({
            canvasContext: context,
            viewport: viewport
          }).promise
          
          const imageUrl = canvas.toDataURL('image/png')
          
          thumbnails.push({
            id: pageNum,
            pageNumber: pageNum,
            imageUrl,
            width: viewport.width,
            height: viewport.height
          })
        }
      }
      
      setPageThumbnails(thumbnails)
    } catch (err) {
      console.error('Thumbnail generation error:', err)
      setError('Error generating page thumbnails. Please try again.')
    }
  }

  const handleDragStart = (e: React.DragEvent, page: PageThumbnail) => {
    setDraggedPage(page)
    e.dataTransfer.effectAllowed = 'move'
    e.dataTransfer.setData('text/html', page.id.toString())
  }

  const handleDragOver = (e: React.DragEvent, targetPageId: number) => {
    e.preventDefault()
    e.dataTransfer.dropEffect = 'move'
    setDragOverPage(targetPageId)
  }

  const handleDragLeave = () => {
    setDragOverPage(null)
  }

  const handleDrop = (e: React.DragEvent, targetPageId: number) => {
    e.preventDefault()
    
    if (draggedPage && draggedPage.id !== targetPageId) {
      const newOrder = [...pageThumbnails]
      const draggedIndex = newOrder.findIndex(p => p.id === draggedPage.id)
      const targetIndex = newOrder.findIndex(p => p.id === targetPageId)
      
      // Remove dragged page from its current position
      const [draggedItem] = newOrder.splice(draggedIndex, 1)
      
      // Insert at target position
      newOrder.splice(targetIndex, 0, draggedItem)
      
      // Update page numbers
      newOrder.forEach((page, index) => {
        page.pageNumber = index + 1
      })
      
      setPageThumbnails(newOrder)
    }
    
    setDraggedPage(null)
    setDragOverPage(null)
  }

  const movePageUp = (pageId: number) => {
    const newOrder = [...pageThumbnails]
    const currentIndex = newOrder.findIndex(p => p.id === pageId)
    
    if (currentIndex > 0) {
      // Swap with previous page
      [newOrder[currentIndex], newOrder[currentIndex - 1]] = [newOrder[currentIndex - 1], newOrder[currentIndex]]
      
      // Update page numbers
      newOrder.forEach((page, index) => {
        page.pageNumber = index + 1
      })
      
      setPageThumbnails(newOrder)
    }
  }

  const movePageDown = (pageId: number) => {
    const newOrder = [...pageThumbnails]
    const currentIndex = newOrder.findIndex(p => p.id === pageId)
    
    if (currentIndex < newOrder.length - 1) {
      // Swap with next page
      [newOrder[currentIndex], newOrder[currentIndex + 1]] = [newOrder[currentIndex + 1], newOrder[currentIndex]]
      
      // Update page numbers
      newOrder.forEach((page, index) => {
        page.pageNumber = index + 1
      })
      
      setPageThumbnails(newOrder)
    }
  }

  const removePage = (pageId: number) => {
    const newOrder = pageThumbnails.filter(p => p.id !== pageId)
    
    // Update page numbers
    newOrder.forEach((page, index) => {
      page.pageNumber = index + 1
    })
    
    setPageThumbnails(newOrder)
  }

  const reorderPDF = async () => {
    if (!file || pageThumbnails.length === 0) {
      setError('Please select a PDF file to reorder')
      return
    }

    setIsProcessing(true)
    setError(null)

    try {
      const arrayBuffer = await file.arrayBuffer()
      const pdf = await PDFDocument.load(arrayBuffer)
      const pages = pdf.getPages()
      
      // Create new PDF with reordered pages
      const newPdf = await PDFDocument.create()
      
      // Add pages in the new order
      for (const thumbnail of pageThumbnails) {
        const originalPageIndex = thumbnail.id - 1 // Convert to 0-based index
        if (originalPageIndex < pages.length) {
          const [copiedPage] = await newPdf.copyPages(pdf, [originalPageIndex])
          newPdf.addPage(copiedPage)
        }
      }

      const reorderedPdfBytes = await newPdf.save()
      const blob = new Blob([reorderedPdfBytes], { type: 'application/pdf' })
      
      const fileName = file.name.replace('.pdf', '') + '_reordered.pdf'
      saveAs(blob, fileName)
    } catch (err) {
      setError('Error reordering PDF. Please check your file and try again.')
      console.error('Reorder error:', err)
    } finally {
      setIsProcessing(false)
    }
  }

  const resetOrder = () => {
    if (file) {
      generateThumbnails(file)
    }
  }

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      <div className="text-center">
        <h2 className="text-3xl font-bold text-gray-900 mb-2">Reorder PDF Pages</h2>
        <p className="text-gray-600">Drag-and-drop page rearranging for reports and portfolios</p>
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
            <FileText className="w-8 h-8 text-purple-500" />
            <div>
              <h3 className="font-semibold text-gray-900">{file.name}</h3>
              <p className="text-sm text-gray-500">{formatFileSize(file.size)}</p>
            </div>
          </div>
          
          <div className="bg-purple-50 border border-purple-200 rounded-lg p-4 mb-6">
            <h4 className="font-semibold text-purple-900 mb-3 flex items-center">
              <Move className="w-4 h-4 mr-2" />
              Page Reordering Features:
            </h4>
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <div className="flex items-center space-x-2">
                  <GripVertical className="w-4 h-4 text-purple-600" />
                  <span className="text-purple-800 text-sm">Drag & drop pages to reorder</span>
                </div>
                <div className="flex items-center space-x-2">
                  <ArrowUp className="w-4 h-4 text-purple-600" />
                  <span className="text-purple-800 text-sm">Use arrow buttons for precise control</span>
                </div>
                <div className="flex items-center space-x-2">
                  <Trash2 className="w-4 h-4 text-purple-600" />
                  <span className="text-purple-800 text-sm">Remove unwanted pages</span>
                </div>
              </div>
              
              <div className="space-y-2">
                <div className="flex items-center space-x-2">
                  <Eye className="w-4 h-4 text-purple-600" />
                  <span className="text-purple-800 text-sm">Visual page thumbnails</span>
                </div>
                <div className="flex items-center space-x-2">
                  <FileText className="w-4 h-4 text-purple-600" />
                  <span className="text-purple-800 text-sm">Perfect for reports & portfolios</span>
                </div>
                <div className="flex items-center space-x-2">
                  <Download className="w-4 h-4 text-purple-600" />
                  <span className="text-purple-800 text-sm">Export reordered PDF</span>
                </div>
              </div>
            </div>
          </div>

          {error && (
            <div className="bg-red-50 border border-red-200 rounded-lg p-4 mb-4">
              <p className="text-red-800 text-sm">{error}</p>
            </div>
          )}

          {/* Page Thumbnails Grid */}
          {pageThumbnails.length > 0 && (
            <div className="space-y-4">
              <div className="flex justify-between items-center">
                <h5 className="font-medium text-gray-900">
                  Pages ({pageThumbnails.length} total)
                </h5>
                <button
                  onClick={resetOrder}
                  className="text-sm text-purple-600 hover:text-purple-800"
                >
                  Reset to Original Order
                </button>
              </div>
              
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {pageThumbnails.map((page, index) => (
                  <div
                    key={page.id}
                    draggable
                    onDragStart={(e) => handleDragStart(e, page)}
                    onDragOver={(e) => handleDragOver(e, page.id)}
                    onDragLeave={handleDragLeave}
                    onDrop={(e) => handleDrop(e, page.id)}
                    className={`
                      relative bg-white border-2 rounded-lg p-3 cursor-move transition-all duration-200
                      ${draggedPage?.id === page.id ? 'opacity-50 scale-95' : ''}
                      ${dragOverPage === page.id ? 'border-purple-400 bg-purple-50' : 'border-gray-200 hover:border-purple-300'}
                    `}
                  >
                    {/* Page Number Badge */}
                    <div className="absolute top-2 left-2 bg-purple-600 text-white text-xs font-bold px-2 py-1 rounded-full z-10">
                      {page.pageNumber}
                    </div>
                    
                    {/* Page Thumbnail */}
                    <div className="mt-6 mb-3">
                      <img
                        src={page.imageUrl}
                        alt={`Page ${page.pageNumber}`}
                        className="w-full h-auto border border-gray-200 rounded"
                        style={{ maxHeight: '200px', objectFit: 'contain' }}
                      />
                    </div>
                    
                    {/* Page Controls */}
                    <div className="flex justify-center space-x-2">
                      <button
                        onClick={() => movePageUp(page.id)}
                        disabled={index === 0}
                        className="p-1 text-gray-600 hover:text-purple-600 disabled:opacity-30 disabled:cursor-not-allowed"
                        title="Move Up"
                      >
                        <ArrowUp className="w-4 h-4" />
                      </button>
                      
                      <button
                        onClick={() => movePageDown(page.id)}
                        disabled={index === pageThumbnails.length - 1}
                        className="p-1 text-gray-600 hover:text-purple-600 disabled:opacity-30 disabled:cursor-not-allowed"
                        title="Move Down"
                      >
                        <ArrowDown className="w-4 h-4" />
                      </button>
                      
                      <button
                        onClick={() => removePage(page.id)}
                        className="p-1 text-gray-600 hover:text-red-600"
                        title="Remove Page"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                    
                    {/* Drag Handle */}
                    <div className="absolute top-2 right-2 text-gray-400">
                      <GripVertical className="w-4 h-4" />
                    </div>
                  </div>
                ))}
              </div>
              
              {pageThumbnails.length === 0 && (
                <div className="text-center py-8 text-gray-500">
                  <FileText className="w-12 h-12 mx-auto mb-2 text-gray-300" />
                  <p>No pages available</p>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      <div className="flex justify-center space-x-4">
        <button onClick={onBack} className="btn-secondary">
          Back to Tools
        </button>
        <button 
          onClick={reorderPDF}
          disabled={!file || pageThumbnails.length === 0 || isProcessing}
          className="btn-primary flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {isProcessing ? (
            <>
              <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>
              Reordering PDF...
            </>
          ) : (
            <>
              <Move className="w-4 h-4" />
              Export Reordered PDF
            </>
          )}
        </button>
      </div>
    </div>
  )
}

export default PDFReorder 
import React, { useState, useCallback, useRef } from 'react'
import { useDropzone } from 'react-dropzone'
import { saveAs } from 'file-saver'
import { Upload, Download, FileText, Presentation, Image as ImageIcon, Settings, Eye, FileImage } from 'lucide-react'
import * as pdfjsLib from 'pdfjs-dist'
import PptxGenJS from 'pptxgenjs'

// Configure pdf.js worker
pdfjsLib.GlobalWorkerOptions.workerSrc = `//cdnjs.cloudflare.com/ajax/libs/pdf.js/${pdfjsLib.version}/pdf.worker.min.js`

interface PDFToPowerPointProps {
  onBack: () => void
}

interface SlideContent {
  pageNumber: number
  text: string
  images: string[]
  title: string
  layout: 'title' | 'content' | 'image' | 'mixed'
}

interface ConversionSettings {
  slidesPerPage: number
  extractImages: boolean
  includePageNumbers: boolean
  autoGenerateTitles: boolean
  preserveFormatting: boolean
  slideLayout: 'title' | 'content' | 'image' | 'mixed'
}

const PDFToPowerPoint: React.FC<PDFToPowerPointProps> = ({ onBack }) => {
  const [file, setFile] = useState<File | null>(null)
  const [isProcessing, setIsProcessing] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [slides, setSlides] = useState<SlideContent[]>([])
  const [showPreview, setShowPreview] = useState(false)
  const [conversionStats, setConversionStats] = useState<any>(null)
  const [settings, setSettings] = useState<ConversionSettings>({
    slidesPerPage: 1,
    extractImages: true,
    includePageNumbers: true,
    autoGenerateTitles: true,
    preserveFormatting: true,
    slideLayout: 'mixed'
  })

  const onDrop = useCallback((acceptedFiles: File[]) => {
    const pdfFile = acceptedFiles[0]
    if (pdfFile && pdfFile.type === 'application/pdf') {
      setFile(pdfFile)
      setError(null)
      setSlides([])
      setShowPreview(false)
      setConversionStats(null)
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

  const extractTextFromPage = async (page: any): Promise<string> => {
    try {
      const textContent = await page.getTextContent()
      let text = ''
      
      for (const item of textContent.items) {
        if ('str' in item && item.str) {
          text += item.str + ' '
        }
      }
      
      return text.trim()
    } catch (error) {
      console.warn('Could not extract text from page:', error)
      return ''
    }
  }

  const extractImagesFromPage = async (page: any, pageNumber: number): Promise<string[]> => {
    try {
      const viewport = page.getViewport({ scale: 1.0 })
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
        return [imageUrl]
      }
    } catch (error) {
      console.warn('Could not extract images from page:', error)
    }
    
    return []
  }

  const generateSlideTitle = (text: string, pageNumber: number): string => {
    if (!settings.autoGenerateTitles) {
      return `Page ${pageNumber}`
    }

    // Extract first meaningful line as title
    const lines = text.split('\n').filter(line => line.trim().length > 3)
    if (lines.length > 0) {
      const firstLine = lines[0].trim()
      // Limit title length
      return firstLine.length > 50 ? firstLine.substring(0, 50) + '...' : firstLine
    }

    return `Page ${pageNumber}`
  }

  const determineSlideLayout = (text: string, images: string[]): 'title' | 'content' | 'image' | 'mixed' => {
    if (settings.slideLayout !== 'mixed') {
      return settings.slideLayout
    }

    const hasImages = images.length > 0
    const hasText = text.trim().length > 50

    if (hasImages && hasText) return 'mixed'
    if (hasImages && !hasText) return 'image'
    if (!hasImages && hasText) return 'content'
    return 'title'
  }

  const processPDF = async () => {
    if (!file) {
      setError('Please select a PDF file to convert')
      return
    }

    setIsProcessing(true)
    setError(null)

    try {
      const arrayBuffer = await file.arrayBuffer()
      const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise
      const numPages = pdf.numPages
      
      const extractedSlides: SlideContent[] = []
      let totalImages = 0
      let totalTextLength = 0
      
      console.log(`Processing ${numPages} pages...`)

      for (let pageNum = 1; pageNum <= numPages; pageNum++) {
        const page = await pdf.getPage(pageNum)
        
        // Extract text
        const pageText = await extractTextFromPage(page)
        totalTextLength += pageText.length
        
        // Extract images if enabled
        let pageImages: string[] = []
        if (settings.extractImages) {
          pageImages = await extractImagesFromPage(page, pageNum)
          totalImages += pageImages.length
        }
        
        // Generate slide content
        const slideTitle = generateSlideTitle(pageText, pageNum)
        const slideLayout = determineSlideLayout(pageText, pageImages)
        
        const slideContent: SlideContent = {
          pageNumber: pageNum,
          text: pageText,
          images: pageImages,
          title: slideTitle,
          layout: slideLayout
        }
        
        extractedSlides.push(slideContent)
        
        // Add multiple slides per page if configured
        if (settings.slidesPerPage > 1 && pageText.length > 200) {
          const textChunks = splitTextIntoChunks(pageText, settings.slidesPerPage)
          for (let i = 1; i < textChunks.length; i++) {
            const chunkSlide: SlideContent = {
              pageNumber: pageNum,
              text: textChunks[i],
              images: i === 0 ? pageImages : [], // Only first chunk gets images
              title: `${slideTitle} (Part ${i + 1})`,
              layout: 'content'
            }
            extractedSlides.push(chunkSlide)
          }
        }
      }

      setSlides(extractedSlides)
      
      // Calculate conversion statistics
      const stats = {
        totalPages: numPages,
        totalSlides: extractedSlides.length,
        totalImages: totalImages,
        totalTextLength,
        averageTextPerSlide: Math.round(totalTextLength / extractedSlides.length),
        imagesPerSlide: totalImages > 0 ? Math.round(totalImages / extractedSlides.length) : 0
      }
      
      setConversionStats(stats)
      setShowPreview(true)
      
      console.log('PDF processing completed successfully')
      
    } catch (err) {
      setError('Error processing PDF. Please check your file and try again.')
      console.error('PDF to PowerPoint error:', err)
    } finally {
      setIsProcessing(false)
    }
  }

  const splitTextIntoChunks = (text: string, chunks: number): string[] => {
    const words = text.split(' ')
    const wordsPerChunk = Math.ceil(words.length / chunks)
    const textChunks: string[] = []
    
    for (let i = 0; i < chunks; i++) {
      const start = i * wordsPerChunk
      const end = Math.min(start + wordsPerChunk, words.length)
      const chunk = words.slice(start, end).join(' ')
      if (chunk.trim()) {
        textChunks.push(chunk)
      }
    }
    
    return textChunks
  }

  const createPowerPoint = async () => {
    if (!file || slides.length === 0) {
      setError('Please process a PDF first')
      return
    }

    setIsProcessing(true)
    setError(null)

    try {
      console.log('Creating PowerPoint presentation...')
      
      // Create a new PowerPoint presentation
      const pptx = new PptxGenJS()
      
      // Set presentation properties
      pptx.author = 'PDFPress'
      pptx.company = 'PDFPress'
      pptx.title = file.name.replace('.pdf', '') + ' Presentation'
      pptx.subject = 'PDF to PowerPoint Conversion'
      
      // Add slides
      for (let i = 0; i < slides.length; i++) {
        const slide = slides[i]
        const pptxSlide = pptx.addSlide()
        
        // Add title
        pptxSlide.addText(slide.title, {
          x: 0.5,
          y: 0.5,
          w: 9,
          h: 1,
          fontSize: 24,
          bold: true,
          color: '363636',
          align: 'center'
        })
        
        // Add content based on layout
        if (slide.layout === 'content' || slide.layout === 'mixed') {
          // Add text content
          const textContent = slide.text.substring(0, 1000) // Limit text length
          pptxSlide.addText(textContent, {
            x: 0.5,
            y: 1.8,
            w: 9,
            h: 5,
            fontSize: 14,
            color: '666666',
            align: 'left',
            valign: 'top',
            wrap: true
          })
        }
        
        // Add images if available
        if (slide.images.length > 0 && slide.layout !== 'content') {
          try {
            // Convert base64 image to blob
            const imageData = slide.images[0]
            const response = await fetch(imageData)
            const blob = await response.blob()
            
            // Convert blob to base64 for PptxGenJS
            const reader = new FileReader()
            reader.onload = () => {
              const base64Data = reader.result as string
              pptxSlide.addImage({
                data: base64Data,
                x: slide.layout === 'image' ? 1 : 6,
                y: slide.layout === 'image' ? 1.8 : 1.8,
                w: slide.layout === 'image' ? 8 : 3,
                h: slide.layout === 'image' ? 5 : 3
              })
            }
            reader.readAsDataURL(blob)
          } catch (imageError) {
            console.warn('Could not add image to slide:', imageError)
          }
        }
        
        // Add page number if enabled
        if (settings.includePageNumbers) {
          pptxSlide.addText(`Page ${slide.pageNumber}`, {
            x: 8.5,
            y: 6.5,
            w: 1,
            h: 0.5,
            fontSize: 10,
            color: '999999',
            align: 'right'
          })
        }
        
        // Add slide number
        pptxSlide.addText(`${i + 1}`, {
          x: 0.5,
          y: 6.5,
          w: 1,
          h: 0.5,
          fontSize: 10,
          color: '999999',
          align: 'left'
        })
      }
      
      // Generate and download the PowerPoint file
      const fileName = file.name.replace('.pdf', '') + '_presentation.pptx'
      await pptx.writeFile({ fileName })
      
      console.log('PowerPoint presentation created successfully')
      setError('PowerPoint presentation created successfully!')
      
    } catch (err) {
      console.error('PowerPoint creation error:', err)
      setError(`Error creating PowerPoint presentation: ${err instanceof Error ? err.message : 'Unknown error'}`)
    } finally {
      setIsProcessing(false)
    }
  }

  const generatePresentationHTML = (): string => {
    const html = `
<!DOCTYPE html>
<html>
<head>
    <title>PDF to PowerPoint Presentation</title>
    <style>
        body { font-family: Arial, sans-serif; margin: 0; padding: 20px; background: #f0f0f0; }
        .slide { background: white; margin: 20px auto; padding: 40px; max-width: 800px; min-height: 500px; box-shadow: 0 4px 8px rgba(0,0,0,0.1); }
        .slide-title { font-size: 32px; font-weight: bold; color: #333; margin-bottom: 30px; border-bottom: 3px solid #007acc; padding-bottom: 10px; }
        .slide-content { font-size: 18px; line-height: 1.6; color: #555; }
        .slide-image { max-width: 100%; height: auto; margin: 20px 0; border: 1px solid #ddd; }
        .page-number { position: absolute; bottom: 20px; right: 40px; font-size: 14px; color: #999; }
        .mixed-layout { display: grid; grid-template-columns: 1fr 1fr; gap: 20px; }
        .image-layout { text-align: center; }
        .content-layout { text-align: left; }
    </style>
</head>
<body>
    <h1 style="text-align: center; color: #007acc; margin-bottom: 40px;">PDF to PowerPoint Presentation</h1>
    
    ${slides.map((slide, index) => `
        <div class="slide">
            <div class="slide-title">${slide.title}</div>
            <div class="slide-content ${slide.layout}-layout">
                ${slide.layout === 'mixed' && slide.images.length > 0 ? `
                    <div class="mixed-layout">
                        <div>${slide.text}</div>
                        <div><img src="${slide.images[0]}" class="slide-image" alt="Slide ${index + 1}" /></div>
                    </div>
                ` : slide.layout === 'image' && slide.images.length > 0 ? `
                    <div class="image-layout">
                        <img src="${slide.images[0]}" class="slide-image" alt="Slide ${index + 1}" />
                        <p>${slide.text}</p>
                    </div>
                ` : `
                    <div class="content-layout">
                        ${slide.text}
                    </div>
                `}
            </div>
            ${settings.includePageNumbers ? `<div class="page-number">Page ${slide.pageNumber}</div>` : ''}
        </div>
    `).join('')}
    
    <div style="text-align: center; margin-top: 40px; color: #666;">
        <p>Generated by PDFPress - PDF to PowerPoint Converter</p>
        <p>Total Slides: ${slides.length} | Total Pages: ${conversionStats?.totalPages || 0}</p>
    </div>
</body>
</html>`

    return html
  }

  const downloadSlidesAsText = () => {
    if (slides.length === 0) return

    const textContent = slides.map((slide, index) => 
      `=== Slide ${index + 1}: ${slide.title} ===\n\n${slide.text}\n\n`
    ).join('')

    const blob = new Blob([textContent], { type: 'text/plain' })
    const fileName = file?.name.replace('.pdf', '') + '_slides.txt'
    saveAs(blob, fileName)
  }

  const updateSetting = (key: keyof ConversionSettings, value: string | number | boolean) => {
    setSettings(prev => ({ ...prev, [key]: value }))
  }

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      <div className="text-center">
        <h2 className="text-3xl font-bold text-gray-900 mb-2">PDF to PowerPoint</h2>
        <p className="text-gray-600">Convert PDFs to PowerPoint presentations with automatic slide generation</p>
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
            <FileText className="w-8 h-8 text-blue-500" />
            <div>
              <h3 className="font-semibold text-gray-900">{file.name}</h3>
              <p className="text-sm text-gray-500">{formatFileSize(file.size)}</p>
            </div>
          </div>
          
          <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 mb-6">
            <h4 className="font-semibold text-blue-900 mb-3 flex items-center">
              <Settings className="w-4 h-4 mr-2" />
              Conversion Settings:
            </h4>
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-blue-800 mb-2">
                  Slides per Page
                </label>
                <select
                  value={settings.slidesPerPage}
                  onChange={(e) => updateSetting('slidesPerPage', parseInt(e.target.value))}
                  className="w-full px-3 py-2 border border-blue-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                >
                  <option value={1}>1 slide per page</option>
                  <option value={2}>2 slides per page</option>
                  <option value={3}>3 slides per page</option>
                  <option value={4}>4 slides per page</option>
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-blue-800 mb-2">
                  Slide Layout
                </label>
                <select
                  value={settings.slideLayout}
                  onChange={(e) => updateSetting('slideLayout', e.target.value as any)}
                  className="w-full px-3 py-2 border border-blue-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                >
                  <option value="mixed">Auto-detect</option>
                  <option value="title">Title slides</option>
                  <option value="content">Content slides</option>
                  <option value="image">Image slides</option>
                </select>
              </div>

              <div className="space-y-2">
                <label className="flex items-center space-x-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={settings.extractImages}
                    onChange={(e) => updateSetting('extractImages', e.target.checked)}
                    className="text-blue-600 focus:ring-blue-500"
                  />
                  <span className="text-blue-800 text-sm">Extract Images</span>
                </label>
                <label className="flex items-center space-x-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={settings.includePageNumbers}
                    onChange={(e) => updateSetting('includePageNumbers', e.target.checked)}
                    className="text-blue-600 focus:ring-blue-500"
                  />
                  <span className="text-blue-800 text-sm">Include Page Numbers</span>
                </label>
                <label className="flex items-center space-x-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={settings.autoGenerateTitles}
                    onChange={(e) => updateSetting('autoGenerateTitles', e.target.checked)}
                    className="text-blue-600 focus:ring-blue-500"
                  />
                  <span className="text-blue-800 text-sm">Auto-generate Titles</span>
                </label>
              </div>
            </div>

            {/* PowerPoint Features */}
            <div className="bg-blue-100 rounded-lg p-3 mt-4">
              <h5 className="font-medium text-blue-900 mb-2 flex items-center">
                <Presentation className="w-4 h-4 mr-2" />
                PowerPoint Features:
              </h5>
              <ul className="text-blue-800 text-sm space-y-1">
                <li>• Automatic slide generation from PDF pages</li>
                <li>• Image extraction and placement</li>
                <li>• Smart layout detection</li>
                <li>• Multiple slides per page option</li>
                <li>• HTML presentation export</li>
                <li>• Professional slide formatting</li>
              </ul>
            </div>
          </div>

          {error && (
            <div className="bg-red-50 border border-red-200 rounded-lg p-4 mb-4">
              <p className="text-red-800 text-sm">{error}</p>
            </div>
          )}

          {showPreview && (
            <div className="space-y-4">
              {/* Conversion Statistics */}
              {conversionStats && (
                <div className="bg-green-50 border border-green-200 rounded-lg p-4">
                  <h5 className="font-medium text-green-900 mb-3">Conversion Statistics:</h5>
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
                    <div>
                      <p className="text-green-800 font-medium">Total Pages</p>
                      <p className="text-green-600">{conversionStats.totalPages}</p>
                    </div>
                    <div>
                      <p className="text-green-800 font-medium">Total Slides</p>
                      <p className="text-green-600">{conversionStats.totalSlides}</p>
                    </div>
                    <div>
                      <p className="text-green-800 font-medium">Images Extracted</p>
                      <p className="text-green-600">{conversionStats.totalImages}</p>
                    </div>
                    <div>
                      <p className="text-green-800 font-medium">Avg Text/Slide</p>
                      <p className="text-green-600">{conversionStats.averageTextPerSlide} chars</p>
                    </div>
                  </div>
                </div>
              )}

              {/* Slides Preview */}
              <div className="bg-gray-50 border border-gray-200 rounded-lg p-4">
                <h5 className="font-medium text-gray-900 mb-3">Slides Preview:</h5>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 max-h-96 overflow-y-auto">
                  {slides.slice(0, 6).map((slide, index) => (
                    <div key={index} className="bg-white border border-gray-300 rounded p-3">
                      <h6 className="font-medium text-gray-900 mb-2 text-sm">
                        Slide {index + 1}: {slide.title}
                      </h6>
                      <p className="text-xs text-gray-600 mb-2">
                        Layout: {slide.layout} | Page: {slide.pageNumber}
                      </p>
                      <p className="text-xs text-gray-700 line-clamp-3">
                        {slide.text.substring(0, 100)}...
                      </p>
                      {slide.images.length > 0 && (
                        <div className="flex items-center mt-2">
                          <ImageIcon className="w-3 h-3 text-blue-500 mr-1" />
                          <span className="text-xs text-blue-600">{slide.images.length} image(s)</span>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
                {slides.length > 6 && (
                  <p className="text-xs text-gray-500 mt-2 text-center">
                    Showing first 6 slides. Total: {slides.length} slides
                  </p>
                )}
              </div>

              {/* Download Options */}
              <div className="flex flex-wrap gap-3">
                <button
                  onClick={createPowerPoint}
                  className="btn-primary flex items-center gap-2"
                >
                  <Presentation className="w-4 h-4" />
                  Create PowerPoint (.pptx)
                </button>
                <button
                  onClick={downloadSlidesAsText}
                  className="btn-secondary flex items-center gap-2"
                >
                  <Download className="w-4 h-4" />
                  Download Slides (.txt)
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      <div className="flex justify-center space-x-4">
        <button onClick={onBack} className="btn-secondary">
          Back to Tools
        </button>
        <button 
          onClick={processPDF}
          disabled={!file || isProcessing}
          className="btn-primary flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {isProcessing ? (
            <>
              <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>
              Converting to PowerPoint...
            </>
          ) : (
            <>
              <Presentation className="w-4 h-4" />
              Convert to PowerPoint
            </>
          )}
        </button>
      </div>
    </div>
  )
}

export default PDFToPowerPoint 
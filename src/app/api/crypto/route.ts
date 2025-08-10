import { NextRequest, NextResponse } from 'next/server'
import { createCipheriv, createDecipheriv, randomBytes } from 'crypto'

const ALGORITHM = 'aes-256-gcm'
const SECRET_KEY = process.env.ENCRYPTION_KEY || 'gekasama-cybersecurity-key-2024'

export async function POST(request: NextRequest) {
  try {
    const { action, text } = await request.json()
    
    if (!action || !text) {
      return NextResponse.json({ 
        error: 'Action (encrypt/decrypt) and text are required' 
      }, { status: 400 })
    }

    if (action === 'encrypt') {
      return await encryptText(text)
    } else if (action === 'decrypt') {
      return await decryptText(text)
    } else {
      return NextResponse.json({ 
        error: 'Invalid action. Use "encrypt" or "decrypt"' 
      }, { status: 400 })
    }

  } catch (error) {
    console.error('Crypto error:', error)
    return NextResponse.json(
      { error: 'Failed to perform cryptographic operation' },
      { status: 500 }
    )
  }
}

async function encryptText(text: string) {
  const iv = randomBytes(16)
  const cipher = createCipheriv(ALGORITHM, SECRET_KEY.slice(0, 32), iv)
  
  let encrypted = cipher.update(text, 'utf8', 'hex')
  encrypted += cipher.final('hex')
  
  const authTag = cipher.getAuthTag()
  
  const result = {
    encrypted: encrypted,
    iv: iv.toString('hex'),
    authTag: authTag.toString('hex'),
    algorithm: ALGORITHM,
    timestamp: new Date().toISOString()
  }
  
  return NextResponse.json({
    success: true,
    data: result
  })
}

async function decryptText(encryptedData: string) {
  try {
    // Parse the encrypted data (expecting JSON format)
    const { encrypted, iv, authTag } = typeof encryptedData === 'string' 
      ? JSON.parse(encryptedData) 
      : encryptedData
    
    if (!encrypted || !iv || !authTag) {
      // Fallback to simple base64 decryption for backward compatibility
      const decoded = Buffer.from(encryptedData, 'base64').toString('utf8')
      return NextResponse.json({
        success: true,
        data: {
          decrypted: decoded,
          method: 'base64',
          timestamp: new Date().toISOString()
        }
      })
    }
    
    const decipher = createDecipheriv(
      ALGORITHM, 
      SECRET_KEY.slice(0, 32), 
      Buffer.from(iv, 'hex')
    )
    
    decipher.setAuthTag(Buffer.from(authTag, 'hex'))
    
    let decrypted = decipher.update(encrypted, 'hex', 'utf8')
    decrypted += decipher.final('utf8')
    
    return NextResponse.json({
      success: true,
      data: {
        decrypted: decrypted,
        algorithm: ALGORITHM,
        timestamp: new Date().toISOString()
      }
    })
    
  } catch (error) {
    // If AES decryption fails, try simple base64 decryption
    try {
      const decoded = Buffer.from(encryptedData, 'base64').toString('utf8')
      return NextResponse.json({
        success: true,
        data: {
          decrypted: decoded,
          method: 'base64',
          timestamp: new Date().toISOString()
        }
      })
    } catch (fallbackError) {
      throw new Error('Decryption failed: Invalid encrypted data')
    }
  }
}
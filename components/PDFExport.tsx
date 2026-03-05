import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView, Platform, ActivityIndicator } from 'react-native';
import { Download, Eye, EyeOff, FileText } from 'lucide-react-native';
import { useThemeStore } from '@/store/themeStore';
import { useArchiveStore } from '@/store/archiveStore';
import { usePrivacyStore } from '@/store/privacyStore';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import * as FileSystem from 'expo-file-system';
import { Tweet } from '@/types/twitter';

interface PDFExportProps {
  onClose: () => void;
}

export default function PDFExport({ onClose }: PDFExportProps) {
  const { colors } = useThemeStore();
  const { archiveData } = useArchiveStore();
  const { networkAccessBlocked } = usePrivacyStore();
  
  const [isGenerating, setIsGenerating] = useState(false);
  const [previewMarkdown, setPreviewMarkdown] = useState<string>('');
  const [includeMedia, setIncludeMedia] = useState(!networkAccessBlocked);
  const [isPreviewReady, setIsPreviewReady] = useState(false);
  
  // Collect all tweets in chronological order (oldest first)
  const getAllTweets = (): Tweet[] => {
    const allTweets: Tweet[] = [];
    
    archiveData.years.forEach(year => {
      year.months.forEach(month => {
        month.days.forEach(day => {
          day.tweets.forEach(tweet => {
            allTweets.push(tweet);
          });
        });
      });
    });
    
    // Sort by date (oldest first)
    return allTweets.sort((a, b) => 
      new Date(a.created_at).getTime() - new Date(b.created_at).getTime()
    );
  };
  
  // Format date for display
  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleDateString('en-US', { 
      weekday: 'long',
      year: 'numeric', 
      month: 'long', 
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };
  
  // Generate Markdown for a single tweet
  const generateTweetMarkdown = (tweet: Tweet, index: number) => {
    const tweetUrl = `https://x.com/${tweet.user.screen_name}/status/${tweet.id}`;
    
    let markdown = `### Tweet #${index + 1}\n\n`;
    markdown += `**Author:** [@${tweet.user.screen_name}](https://x.com/${tweet.user.screen_name}) - ${tweet.user.name}\n\n`;
    markdown += `**Date:** ${formatDate(tweet.created_at)}\n\n`;
    markdown += `**Content:**\n\n${tweet.text}\n\n`;
    
    if (includeMedia && tweet.media && tweet.media.length > 0) {
      markdown += `**Media:** [View image](${tweet.media[0].url})\n\n`;
    }
    
    markdown += `**Engagement:**\n- Retweets: ${tweet.retweet_count}\n- Likes: ${tweet.favorite_count}\n\n`;
    markdown += `**Link:** [View on X](${tweetUrl})\n\n`;
    markdown += `---\n\n`;
    
    return markdown;
  };
  
  // Generate Markdown for the entire archive
  const generateMarkdown = () => {
    const tweets = getAllTweets();
    const screenName = tweets[0]?.user.screen_name || 'elenamoreno';
    
    let markdown = `# Twitter Archive Export\n\n`;
    markdown += `**Account:** @${screenName}\n\n`;
    markdown += `**Generated:** ${new Date().toLocaleString()}\n\n`;
    markdown += `**Statistics:**\n`;
    markdown += `- Total Tweets: ${tweets.length}\n`;
    markdown += `- Years Covered: ${archiveData.years.length}\n`;
    markdown += `- Media Included: ${includeMedia ? 'Yes' : 'No'}\n`;
    markdown += `- Export Mode: ${includeMedia ? 'Online' : 'Offline'}\n`;
    markdown += `- Privacy Protected: ${networkAccessBlocked ? 'Yes' : 'No'}\n\n`;
    markdown += `---\n\n`;
    
    // Add all tweets
    tweets.forEach((tweet, index) => {
      markdown += generateTweetMarkdown(tweet, index);
    });
    
    markdown += `## Export Information\n\n`;
    markdown += `This archive was exported using Twitter Archive Explorer.\n`;
    markdown += `Export Date: ${new Date().toLocaleString()}\n`;
    
    return markdown;
  };
  
  // Generate preview Markdown
  useEffect(() => {
    const generatePreview = async () => {
      setIsPreviewReady(false);
      const markdown = generateMarkdown();
      setPreviewMarkdown(markdown);
      setIsPreviewReady(true);
    };
    
    generatePreview();
  }, [includeMedia]);
  
  // Generate and download Markdown
  const generateAndDownload = async () => {
    try {
      setIsGenerating(true);
      
      // Generate Markdown
      const markdown = generateMarkdown();
      const filename = `TwitterArchive_${new Date().toISOString().split('T')[0]}.md`;
      
      if (Platform.OS === 'web') {
        // For web: Create a blob and trigger download
        const blob = new Blob([markdown], { type: 'text/markdown;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = filename;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
        
        console.log('Markdown file downloaded successfully');
      } else {
        // For mobile: Save to file system and share
        const markdownPath = `${FileSystem.documentDirectory}${filename}`;
        
        await FileSystem.writeAsStringAsync(markdownPath, markdown, {
          encoding: FileSystem.EncodingType.UTF8,
        });
        
        // Share the file
        if (await Sharing.isAvailableAsync()) {
          await Sharing.shareAsync(markdownPath);
        }
      }
      
      setIsGenerating(false);
    } catch (error) {
      console.error('Error generating Markdown:', error);
      setIsGenerating(false);
    }
  };
  
  // Toggle media inclusion
  const toggleMediaInclusion = () => {
    // If network access is blocked, we can't include media
    if (networkAccessBlocked && !includeMedia) {
      return;
    }
    
    setIncludeMedia(!includeMedia);
  };
  
  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <View style={[styles.header, { backgroundColor: colors.card, borderBottomColor: colors.border }]}>
        <Text style={[styles.title, { color: colors.text }]}>Export Archive</Text>
        <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
          Download as Markdown
        </Text>
      </View>
      
      <ScrollView style={styles.content}>
        {/* Media Toggle */}
        <View style={[styles.section, { backgroundColor: colors.card }]}>
          <View style={styles.sectionHeader}>
            <Text style={[styles.sectionTitle, { color: colors.text }]}>Export Options</Text>
          </View>
          
          <TouchableOpacity 
            style={[styles.optionRow, { borderBottomColor: colors.border }]}
            onPress={toggleMediaInclusion}
            disabled={networkAccessBlocked && !includeMedia}
          >
            <View style={styles.optionContent}>
              <Text style={[styles.optionLabel, { color: colors.text }]}>
                Include Media Links
              </Text>
              <Text style={[styles.optionDescription, { color: colors.textSecondary }]}>
                {networkAccessBlocked 
                  ? 'Disabled (Offline mode active)'
                  : 'Include links to tweet images'}
              </Text>
            </View>
            <View style={[
              styles.toggle,
              { 
                backgroundColor: includeMedia ? '#1DA1F2' : colors.border,
              }
            ]}>
              <View style={[
                styles.toggleCircle,
                { 
                  transform: [{ translateX: includeMedia ? 20 : 0 }],
                  backgroundColor: colors.card
                }
              ]} />
            </View>
          </TouchableOpacity>
        </View>
        
        {/* Preview Section */}
        {isPreviewReady && (
          <View style={[styles.section, { backgroundColor: colors.card }]}>
            <View style={styles.sectionHeader}>
              <Text style={[styles.sectionTitle, { color: colors.text }]}>Preview</Text>
            </View>
            <View style={styles.previewContainer}>
              <ScrollView style={styles.previewScroll}>
                <Text style={[styles.previewText, { color: colors.text }]}>
                  {previewMarkdown.substring(0, 1000)}...
                </Text>
              </ScrollView>
            </View>
          </View>
        )}
        
        {/* Format Info */}
        <View style={[styles.section, { backgroundColor: colors.card }]}>
          <View style={styles.sectionHeader}>
            <Text style={[styles.sectionTitle, { color: colors.text }]}>Format Information</Text>
          </View>
          <View style={styles.infoContent}>
            <Text style={[styles.infoText, { color: colors.text }]}>
              📄 <Text style={{ fontWeight: 'bold' }}>Markdown (.md)</Text> - A universal text format that can be opened with any text editor, Notion, Obsidian, or converted to other formats.
            </Text>
            <Text style={[styles.infoText, { color: colors.textSecondary, marginTop: 8 }]}>
              ✓ Direct download to your device
              {'\n'}✓ Fully structured and readable
              {'\n'}✓ Includes all tweet data
              {'\n'}✓ Compatible with all platforms
            </Text>
          </View>
        </View>
        
        {/* Action Buttons */}
        <View style={[styles.section, { backgroundColor: colors.card }]}>
          <TouchableOpacity 
            style={[styles.button, styles.downloadButton, { opacity: isGenerating ? 0.6 : 1 }]}
            onPress={generateAndDownload}
            disabled={isGenerating}
          >
            {isGenerating ? (
              <ActivityIndicator color="white" />
            ) : (
              <>
                <Download size={20} color="white" />
                <Text style={styles.buttonText}>Download Markdown</Text>
              </>
            )}
          </TouchableOpacity>
          
          <TouchableOpacity 
            style={[styles.button, styles.closeButton]}
            onPress={onClose}
            disabled={isGenerating}
          >
            <Text style={[styles.buttonText, { color: colors.text }]}>Close</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
  },
  title: {
    fontSize: 20,
    fontWeight: 'bold',
    marginBottom: 4,
  },
  subtitle: {
    fontSize: 14,
  },
  content: {
    flex: 1,
    padding: 16,
  },
  section: {
    borderRadius: 8,
    marginBottom: 16,
    overflow: 'hidden',
  },
  sectionHeader: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#E1E8ED',
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '600',
  },
  optionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
  },
  optionContent: {
    flex: 1,
    marginRight: 16,
  },
  optionLabel: {
    fontSize: 16,
    fontWeight: '500',
    marginBottom: 4,
  },
  optionDescription: {
    fontSize: 13,
  },
  toggle: {
    width: 50,
    height: 28,
    borderRadius: 14,
    padding: 2,
    justifyContent: 'center',
  },
  toggleCircle: {
    width: 24,
    height: 24,
    borderRadius: 12,
  },
  previewContainer: {
    padding: 16,
    maxHeight: 300,
    backgroundColor: '#F5F5F5',
  },
  previewScroll: {
    flex: 1,
  },
  previewText: {
    fontSize: 12,
    fontFamily: 'monospace',
    lineHeight: 18,
  },
  infoContent: {
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  infoText: {
    fontSize: 14,
    lineHeight: 20,
  },
  button: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 8,
    marginBottom: 12,
  },
  downloadButton: {
    backgroundColor: '#1DA1F2',
  },
  closeButton: {
    backgroundColor: '#E1E8ED',
  },
  buttonText: {
    fontSize: 16,
    fontWeight: '600',
    marginLeft: 8,
    color: 'white',
  },
});

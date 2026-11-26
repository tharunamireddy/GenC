const questions: [string,string,string,string,string,string,string[][]][] = [
    ['Sum of two numbers','Foundations','Easy','Read two integers and print their sum.','3 5','8',[['-2 7','5'],['0 0','0'],['100 200','300']]],
    ['Even or odd','Foundations','Easy','Read an integer. Print Even if it is even; otherwise print Odd.','8','Even',[['7','Odd'],['0','Even'],['-4','Even']]],
    ['Largest of three','Conditionals','Easy','Read three integers and print the largest.','4 12 9','12',[['-1 -5 -2','-1'],['3 3 3','3']]],
    ['Sum from 1 to n','Loops','Easy','Read a positive integer n. Print the sum of integers from 1 to n.','5','15',[['1','1'],['10','55'],['100','5050']]],
    ['Reverse a string','Strings','Easy','Read a line of text and print it in reverse.','hello','olleh',[['GenC','CneG'],['a','a']]],
    ['Count the vowels','Strings','Medium','Read a line and print the number of vowels (a, e, i, o, u), ignoring case.','Hello World','3',[['AEIOU','5'],['rhythm','0']]],
    ['Palindrome check','Strings','Medium','Read a lowercase word. Print Yes if it is a palindrome, otherwise No.','level','Yes',[['hello','No'],['a','Yes']]],
    ['Maximum in an array','Arrays','Easy','Read n, then n space-separated integers. Print the maximum value.','5\n2 8 3 9 1','9',[['3\n-5 -2 -8','-2'],['1\n7','7']]],
    ['Remove duplicates','Arrays','Medium','Read n followed by n integers. Print unique values in their original order, separated by spaces.','5\n1 2 2 3 1','1 2 3',[['3\n4 4 4','4'],['3\n1 2 3','1 2 3']]],
    ['Binary search','Searching','Medium','Read n, a sorted array of n integers, and a target. Print its zero-based index or -1.','5\n1 3 5 7 9\n7','3',[['3\n1 2 3\n8','-1']]],
    ['Balanced brackets','Stacks','Hard','Read a string of parentheses. Print Yes if balanced, otherwise No.','(())','Yes',[['(()','No'],['()()','Yes']]],
    ['First non-repeating character','Strings','Hard','Read a lowercase word. Print the first character that occurs once, or -1 if none.','swiss','w',[['aabb','-1'],['abc','a']]],
   ];
export function foundationQuestions(language:string){
 return questions.map(([title,topic,difficulty,prompt,input,output,hidden],i)=>({title,topic,difficulty,prompt,language,order:i+1,points:difficulty==='Hard'?100:difficulty==='Medium'?75:50,samples:[{input,output}],tests:hidden.map(([input,output])=>({input,output})),version:1}));
}
